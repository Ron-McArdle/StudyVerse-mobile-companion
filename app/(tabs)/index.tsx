import { router } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View, useColorScheme, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { studySessionsApi, StudySession, ApiError } from '@/utils/api';
import { NotificationService } from '@/utils/notifications';

export default function StudyAppRedesign() {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const { user } = useAuth();

  // State for study sessions
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [todayStats, setTodayStats] = useState({
    completed: 0,
    remaining: 0,
    totalStudyTime: 0
  });

  const theme = isDarkMode ? darkTheme : lightTheme;

  // Fetch study sessions
  const fetchSessions = async () => {
    try {
      console.log('[Home] Fetching study sessions for user:', user?.email);
      const fetchedSessions = await studySessionsApi.getSessions();
      setSessions(fetchedSessions);
      calculateTodayStats(fetchedSessions);

      // Schedule notifications for upcoming sessions
      await NotificationService.scheduleSessionReminders(fetchedSessions);

      console.log('[Home] Successfully fetched', fetchedSessions.length, 'sessions');
    } catch (error) {
      console.error('[Home] Error fetching sessions:', error);
      if (error instanceof ApiError && error.status !== 401) {
        Alert.alert('Error', 'Failed to load study sessions. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate today's statistics
  const calculateTodayStats = (sessions: StudySession[]) => {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    const todaySessions = sessions.filter(session => {
      const sessionDate = new Date(session.startTime);
      return sessionDate >= todayStart && sessionDate < todayEnd;
    });

    const completed = todaySessions.filter(s => s.status === 'completed').length;
    const remaining = todaySessions.filter(s => s.status === 'scheduled').length;

    const totalStudyTime = todaySessions.reduce((total, session) => {
      if (session.status === 'completed') {
        const start = new Date(session.startTime);
        const end = new Date(session.endTime);
        return total + (end.getTime() - start.getTime()) / (1000 * 60 * 60); // Convert to hours
      }
      return total;
    }, 0);

    setTodayStats({
      completed,
      remaining,
      totalStudyTime: Math.round(totalStudyTime * 10) / 10 // Round to 1 decimal place
    });
  };

  // Handle refresh
  const onRefresh = async () => {
    setIsRefreshing(true);
    await fetchSessions();
    setIsRefreshing(false);
  };

  // Mark session as complete
  const handleMarkComplete = async (sessionId: string) => {
    try {
      console.log('[Home] Marking session complete:', sessionId);
      await studySessionsApi.markComplete(sessionId);

      // Update local state
      setSessions(prevSessions =>
        prevSessions.map(session =>
          session._id === sessionId
            ? { ...session, status: 'completed' as const, progress: 100 }
            : session
        )
      );

      // Recalculate stats
      const updatedSessions = sessions.map(session =>
        session._id === sessionId
          ? { ...session, status: 'completed' as const, progress: 100 }
          : session
      );
      calculateTodayStats(updatedSessions);

      Alert.alert('Success', 'Study session marked as complete!');
    } catch (error) {
      console.error('[Home] Error marking session complete:', error);
      Alert.alert('Error', 'Failed to mark session as complete. Please try again.');
    }
  };



  // Get upcoming sessions (next 3 sessions)
  const getUpcomingSessions = () => {
    const now = new Date();
    return sessions
      .filter(session => {
        const sessionStart = new Date(session.startTime);
        return sessionStart > now && session.status === 'scheduled';
      })
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .slice(0, 3);
  };

  // Format time for display
  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Format date for display
  const formatDate = () => {
    const today = new Date();
    return today.toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  };

  // Get greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  // Load data on component mount
  useEffect(() => {
    if (user) {
      // Initialize notifications and fetch sessions
      NotificationService.requestPermissions();
      fetchSessions();
    }
  }, [user]);

  // Helper functions for UI
  const getSubjectColor = (subject: string) => {
    const colors = {
      'Mathematics': '#3b82f6',
      'Math': '#3b82f6',
      'Physics': '#8b5cf6',
      'Chemistry': '#10b981',
      'Biology': '#f59e0b',
      'English': '#ef4444',
      'History': '#8b5cf6',
      'Computer Science': '#06b6d4',
      'Programming': '#06b6d4',
    };
    return colors[subject as keyof typeof colors] || '#6b7280';
  };

  const getSubjectIcon = (subject: string) => {
    const icons = {
      'Mathematics': '📊',
      'Math': '📊',
      'Physics': '⚡',
      'Chemistry': '🧪',
      'Biology': '🧬',
      'English': '📝',
      'History': '📜',
      'Computer Science': '💻',
      'Programming': '💻',
    };
    return icons[subject as keyof typeof icons] || '📚';
  };

  const upcomingSessions = getUpcomingSessions();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <StatusBar 
        barStyle={isDarkMode ? "light-content" : "dark-content"} 
        backgroundColor={theme.primary} 
      />
      
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.primary }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={[styles.greeting, { color: theme.headerText }]}>
              {getGreeting()}, {user?.displayName || user?.name || 'Student'}
            </Text>
            <Text style={[styles.date, { color: theme.headerSubtext }]}>
              {formatDate()}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.notificationContainer} onPress={() => router.push('/notifications')}>
              <View style={[styles.notificationIcon, { backgroundColor: theme.notificationBackground }]}>
                <Text style={styles.bellIcon}>🔔</Text>
              </View>
              {upcomingSessions.length > 0 && <View style={styles.notificationBadge} />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Stats */}
        <View style={[styles.quickStats, { backgroundColor: theme.statsBackground }]}>
          <View style={styles.statsHeader}>
            <Text style={styles.statsIcon}>📈</Text>
            <Text style={[styles.statsTitle, { color: theme.statsTitle }]}>Today's Progress</Text>
            {isLoading && (
              <ActivityIndicator
                size="small"
                color={theme.statsTitle}
                style={{ marginLeft: 8 }}
              />
            )}
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.statsNumber }]}>
                {todayStats.completed}
              </Text>
              <Text style={[styles.statLabel, { color: theme.statsLabel }]}>Completed</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.statsNumber }]}>
                {todayStats.remaining}
              </Text>
              <Text style={[styles.statLabel, { color: theme.statsLabel }]}>Remaining</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.statsNumber }]}>
                {todayStats.totalStudyTime}h
              </Text>
              <Text style={[styles.statLabel, { color: theme.statsLabel }]}>Study Time</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Dashboard Stats - Compact Side by Side */}
        <View style={styles.dashboardRow}>
          {/* Weekly Progress Tracker */}
          <View style={[styles.compactCard, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.compactCardHeader}>
              <Text style={styles.compactCardIcon}>📊</Text>
              <Text style={[styles.compactCardTitle, { color: theme.cardTitle }]}>Weekly Progress</Text>
            </View>

            <View style={styles.compactProgressContainer}>
              <View style={styles.progressFraction}>
                <Text style={[styles.compactFractionCurrent, { color: theme.primary }]}>
                  {sessions.filter(s => {
                    const sessionDate = new Date(s.startTime);
                    const weekStart = new Date();
                    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
                    const weekEnd = new Date(weekStart);
                    weekEnd.setDate(weekEnd.getDate() + 7);
                    return sessionDate >= weekStart && sessionDate < weekEnd && s.status === 'completed';
                  }).length}
                </Text>
                <Text style={[styles.compactFractionSeparator, { color: theme.cardSubtext }]}> / </Text>
                <Text style={[styles.compactFractionTotal, { color: theme.cardSubtext }]}>
                  {sessions.filter(s => {
                    const sessionDate = new Date(s.startTime);
                    const weekStart = new Date();
                    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
                    const weekEnd = new Date(weekStart);
                    weekEnd.setDate(weekEnd.getDate() + 7);
                    return sessionDate >= weekStart && sessionDate < weekEnd;
                  }).length}
                </Text>
              </View>
              <Text style={[styles.compactProgressDescription, { color: theme.cardSubtext }]}>
                sessions this week
              </Text>
            </View>
          </View>

          {/* Session Completion Streak */}
          <View style={[styles.compactCard, { backgroundColor: theme.cardBackground }]}>
            <View style={styles.compactCardHeader}>
              <Text style={styles.compactCardIcon}>🔥</Text>
              <Text style={[styles.compactCardTitle, { color: theme.cardTitle }]}>Completion Streak</Text>
            </View>

            <View style={styles.compactStreakContainer}>
              <Text style={[styles.compactStreakNumber, { color: theme.primary }]}>
                {sessions.filter(s => s.status === 'completed').length}
              </Text>
              <Text style={[styles.compactStreakLabel, { color: theme.cardSubtext }]}>
                sessions
              </Text>
            </View>
          </View>
        </View>

        {/* Upcoming Sessions */}
        <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
          <View style={styles.cardHeaderWithAction}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>📅</Text>
              <Text style={[styles.cardTitle, { color: theme.cardTitle }]}>Upcoming Sessions</Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push('/pages/UpcomingSessions')}
            >
              <Text style={[styles.seeAllButton, { color: theme.primary }]}>See All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.sessionsList}>
            {isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.primary} />
                <Text style={[styles.loadingText, { color: theme.cardSubtext }]}>
                  Loading your study sessions...
                </Text>
              </View>
            ) : upcomingSessions.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>📚</Text>
                <Text style={[styles.emptyTitle, { color: theme.cardTitle }]}>
                  No upcoming sessions
                </Text>
                <Text style={[styles.emptySubtitle, { color: theme.cardSubtext }]}>
                  Create your first study session to get started!
                </Text>
              </View>
            ) : (
              upcomingSessions.map((session, index) => {
                const isToday = new Date(session.startTime).toDateString() === new Date().toDateString();
                const subjectColor = getSubjectColor(session.subject);

                return (
                  <View key={session._id} style={[styles.sessionCard, {
                    backgroundColor: theme.primary + '10', // Light violet background
                    borderColor: theme.primary + '40', // Violet border
                    borderWidth: 1.5,
                  }]}>
                    <View style={styles.sessionHeader}>
                      <View style={styles.sessionLeft}>
                        <View style={[styles.subjectIcon, {
                          backgroundColor: theme.primary,
                          shadowColor: theme.primary,
                          shadowOffset: { width: 0, height: 2 },
                          shadowOpacity: 0.3,
                          shadowRadius: 4,
                          elevation: 4,
                        }]}>
                          <Text style={styles.subjectIconText}>
                            {getSubjectIcon(session.subject)}
                          </Text>
                        </View>
                        <View style={styles.sessionInfo}>
                          <View style={styles.sessionTags}>
                            <View style={[styles.tag, {
                              backgroundColor: theme.primary + '25',
                              borderColor: theme.primary + '50',
                              borderWidth: 1,
                            }]}>
                              <Text style={[styles.tagText, { color: theme.primary, fontWeight: '600' }]}>
                                {session.subject}
                              </Text>
                            </View>
                            {isToday && (
                              <View style={[styles.todayTag, {
                                backgroundColor: theme.primary,
                                shadowColor: theme.primary,
                                shadowOffset: { width: 0, height: 1 },
                                shadowOpacity: 0.3,
                                shadowRadius: 2,
                                elevation: 2,
                              }]}>
                                <Text style={[styles.todayTagText, { color: '#ffffff', fontWeight: '600' }]}>
                                  Today
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={[styles.sessionTitle, { color: theme.cardTitle, fontWeight: '700' }]}>
                            {session.description || session.subject}
                          </Text>
                          <Text style={[styles.sessionSubtitle, { color: theme.cardSubtext }]}>
                            {session.documents && session.documents.length > 0
                              ? `${session.documents.length} document${session.documents.length > 1 ? 's' : ''}`
                              : 'Study session'
                            }
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.sessionFooter}>
                      <View style={styles.timeContainer}>
                        <Text style={styles.timeIcon}>🕐</Text>
                        <Text style={[styles.timeText, { color: theme.cardSubtext, fontWeight: '500' }]}>
                          {formatTime(session.startTime)} - {formatTime(session.endTime)}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, {
                        backgroundColor: session.status === 'completed' ? theme.primary : theme.primary + 'CC',
                        shadowColor: theme.primary,
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.3,
                        shadowRadius: 3,
                        elevation: 3,
                      }]}>
                        <Text style={[styles.statusText, { fontWeight: '600' }]}>
                          {session.status === 'completed' ? 'Completed' : 'Upcoming'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>

        {/* Achievement Badge */}
        {todayStats.completed > 0 && (
          <View style={[styles.achievementCard, { backgroundColor: theme.achievementBackground }]}>
            <View style={styles.achievementContent}>
              <View style={[styles.achievementIcon, { backgroundColor: theme.achievementIconBackground }]}>
                <Text style={styles.achievementIconText}>
                  {todayStats.completed >= 3 ? '🏆' : todayStats.completed >= 2 ? '🌟' : '🎯'}
                </Text>
              </View>
              <View style={styles.achievementText}>
                <Text style={[styles.achievementTitle, { color: theme.achievementTitle }]}>
                  {todayStats.completed >= 3
                    ? 'Excellent Progress!'
                    : todayStats.completed >= 2
                    ? 'Great Work!'
                    : 'Good Start!'
                  }
                </Text>
                <Text style={[styles.achievementSubtitle, { color: theme.achievementSubtitle }]}>
                  You've completed {todayStats.completed} session{todayStats.completed > 1 ? 's' : ''} today.
                  {todayStats.totalStudyTime > 0 && ` Total study time: ${todayStats.totalStudyTime}h`}
                </Text>
              </View>
            </View>
          </View>
        )}

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Bottom Navigation removed to avoid duplicate with Tabs */}
    </View>
  );
}

// Light Theme
const lightTheme = {
  background: '#faf8ff', // Light violet background
  primary: '#6366f1',
  cardBackground: '#ffffff',
  cardTitle: '#1f2937', // Black text for readability
  cardSubtext: '#374151', // Dark grey for secondary text
  headerText: '#ffffff',
  headerSubtext: '#c7d2fe',
  statsBackground: 'rgba(255,255,255,0.1)',
  statsTitle: '#c7d2fe',
  statsNumber: '#ffffff',
  statsLabel: '#c7d2fe',
  toggleBackground: 'rgba(255,255,255,0.1)',
  notificationBackground: 'rgba(255,255,255,0.1)',
  mathSessionBackground: '#eff6ff',
  mathSessionBorder: '#dbeafe',
  physicsSessionBackground: '#faf5ff',
  physicsSessionBorder: '#f3e8ff',
  mathTagBackground: '#dbeafe',
  physicsTagBackground: '#f3e8ff',
  todayTagBackground: '#6366f1', // Violet today tag
  todayTagText: '#ffffff', // White text on violet
  achievementBackground: '#6366f1', // Violet achievement background
  achievementIconBackground: 'rgba(255,255,255,0.2)',
  achievementTitle: '#ffffff',
  achievementSubtitle: 'rgba(255,255,255,0.9)',
  bottomNavBackground: '#ffffff',
  bottomNavBorder: '#c4b5fd', // Violet border
  navIconBackground: '#f3f4f6',
  navLabel: '#6366f1', // Violet labels
};

// Dark Theme
const darkTheme = {
  background: '#1a1625', // Dark violet background
  primary: '#6366f1',
  cardBackground: '#2d1b3d', // Dark violet card background
  cardTitle: '#e4d4f4', // Light violet text
  cardSubtext: '#b794c8', // Violet-tinted text instead of grey
  headerText: '#ffffff',
  headerSubtext: '#c7d2fe',
  statsBackground: 'rgba(255,255,255,0.05)',
  statsTitle: '#c7d2fe',
  statsNumber: '#ffffff',
  statsLabel: '#c7d2fe',
  toggleBackground: 'rgba(255,255,255,0.1)',
  notificationBackground: 'rgba(255,255,255,0.1)',
  mathSessionBackground: '#1e3a8a20',
  mathSessionBorder: '#1e3a8a40',
  physicsSessionBackground: '#581c8740',
  physicsSessionBorder: '#581c8760',
  mathTagBackground: '#1e3a8a40',
  physicsTagBackground: '#581c8760',
  todayTagBackground: '#6366f1', // Violet today tag
  todayTagText: '#ffffff', // White text on violet
  achievementBackground: '#6366f1', // Violet achievement background
  achievementIconBackground: 'rgba(255,255,255,0.1)',
  achievementTitle: '#ffffff',
  achievementSubtitle: 'rgba(255,255,255,0.9)',
  bottomNavBackground: '#2d1b3d', // Dark violet nav
  bottomNavBorder: '#4c1d95', // Violet border
  navIconBackground: '#4c1d95', // Violet icon background
  navLabel: '#b794c8', // Violet-tinted labels
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  date: {
    fontSize: 14,
    marginTop: 2,
  },
  notificationContainer: {
    position: 'relative',
  },
  notificationIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bellIcon: {
    fontSize: 20,
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#f97316',
  },
  quickStats: {
    borderRadius: 20,
    padding: 16,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statsIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  statsTitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    marginTop: -10,
  },
  scrollContent: {
    paddingBottom: 100, // Extra padding for tab bar
  },
  card: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardHeaderWithAction: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  seeAllButton: {
    fontSize: 14,
    fontWeight: '500',
  },
  progressGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  progressItem: {
    alignItems: 'center',
  },
  progressCircle: {
    marginBottom: 12,
  },
  progressRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressNumber: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  sessionsList: {
    gap: 16,
  },
  sessionCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  sessionHeader: {
    marginBottom: 12,
  },
  sessionLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  subjectIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  subjectIconText: {
    fontSize: 16,
  },
  sessionInfo: {
    flex: 1,
  },
  sessionTags: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '500',
  },
  todayTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  todayTagText: {
    fontSize: 10,
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  sessionSubtitle: {
    fontSize: 14,
  },
  sessionFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  timeText: {
    fontSize: 14,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  achievementCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  achievementContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  achievementIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  achievementIconText: {
    fontSize: 20,
  },
  achievementText: {
    flex: 1,
  },
  achievementTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  achievementSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  bottomSpacing: {
    height: 20,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  // Weekly Progress Tracker styles
  weeklyProgressContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  progressFraction: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  fractionCurrent: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  fractionSeparator: {
    fontSize: 24,
    fontWeight: '300',
  },
  fractionTotal: {
    fontSize: 24,
    fontWeight: '300',
  },
  progressDescription: {
    fontSize: 14,
    textAlign: 'center',
  },
  // Session Completion Streak styles
  streakContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  streakNumber: {
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  streakLabel: {
    fontSize: 14,
    textAlign: 'center',
  },
  // Compact Dashboard Styles
  dashboardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  compactCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  compactCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  compactCardIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  compactCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  compactProgressContainer: {
    alignItems: 'center',
  },
  compactFractionCurrent: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  compactFractionSeparator: {
    fontSize: 18,
    fontWeight: '300',
  },
  compactFractionTotal: {
    fontSize: 18,
    fontWeight: '300',
  },
  compactProgressDescription: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  compactStreakContainer: {
    alignItems: 'center',
  },
  compactStreakNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  compactStreakLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    justifyContent: 'space-around',
  },
  navItem: {
    alignItems: 'center',
    gap: 4,
  },
  navIcon: {
    width: 32,
    height: 32,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeNavIcon: {
    // backgroundColor handled by theme
  },
  navIconText: {
    fontSize: 14,
  },
  activeNavIconText: {
    fontSize: 14,
  },
  navLabel: {
    fontSize: 12,
  },
  activeNavLabel: {
    fontWeight: '500',
  },
});