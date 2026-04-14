import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  FlatList,
} from 'react-native';
import ImageViewing from 'react-native-image-viewing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { db, auth } from '../firebase.config';
import {
  collection,
  doc,
  getDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';

const DARK_PURPLE = '#4B0082';
const VIEWER_BG = '#1C0F2E';
const HEADER_PURPLE = '#3d0066';
const CARD_BG = '#5c1a9a';
const ACCENT = '#9d4edd';
const ACCENT_LIGHT = '#c77dff';
const TEXT_WHITE = '#ffffff';
const TEXT_MUTED = 'rgba(255,255,255,0.85)';

function StarRating({ value, size = 20, editable, onSelect }) {
  const stars = [1, 2, 3, 4, 5];
  return (
    <View style={styles.starRow}>
      {stars.map((star) => (
        <TouchableOpacity
          key={star}
          onPress={() => editable && onSelect && onSelect(star)}
          disabled={!editable}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.starTouch}
        >
          <Ionicons
            name={star <= value ? 'star' : 'star-outline'}
            size={size}
            color={star <= value ? '#ffc107' : 'rgba(255,255,255,0.4)'}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

export default function SpotDetailsScreen() {
  const { spotId } = useLocalSearchParams();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [spot, setSpot] = useState(null);
  const [spotImages, setSpotImages] = useState([]);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCommentText, setNewCommentText] = useState('');
  const [newRating, setNewRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isViewerVisible, setIsViewerVisible] = useState(false);
  const commentsUnsubscribeRef = useRef(null);
  const imagesUnsubscribeRef = useRef(null);

  // Compute spot status from opening/closing times (recalculated on each render)
  const getSpotStatus = (s) => {
    if (!s) return 'no-hours';
    const open = s.openingTime ?? null;
    const close = s.closingTime ?? null;
    if (open == null && close == null) return 'no-hours';
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const parseHHmm = (str) => {
      if (!str || typeof str !== 'string') return null;
      const m = str.trim().match(/^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/);
      return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
    };
    const openMins = parseHHmm(open);
    const closeMins = parseHHmm(close);
    if (openMins == null && closeMins == null) return 'no-hours';
    const o = openMins ?? 0;
    const c = closeMins ?? 24 * 60 - 1;
    if (o <= c) return currentMins >= o && currentMins <= c ? 'open' : 'closed';
    return currentMins >= o || currentMins <= c ? 'open' : 'closed';
  };

  const spotStatus = getSpotStatus(spot);

  // Images for full-screen viewer: { uri } format, memoized to avoid re-renders
  const viewerImages = useMemo(
    () => spotImages.map((img) => ({ uri: img.imageUrl })),
    [spotImages]
  );

  const openImageViewer = useCallback((index) => {
    setSelectedImageIndex(index);
    setIsViewerVisible(true);
  }, []);

  const renderGalleryItem = useCallback(
    ({ item, index }) => (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => openImageViewer(index)}
      >
        <Image source={{ uri: item.imageUrl }} style={styles.galleryImage} />
      </TouchableOpacity>
    ),
    [openImageViewer]
  );

  // Load spot document
  useEffect(() => {
    if (!spotId || !db) return;
    const load = async () => {
      try {
        const spotRef = doc(db, 'spots', spotId);
        const snap = await getDoc(spotRef);
        if (snap.exists()) setSpot({ id: snap.id, ...snap.data() });
        else setSpot(null);
      } catch (e) {
        console.error('Load spot error:', e);
        setSpot(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [spotId, db]);

  // Real-time images subcollection
  useEffect(() => {
    if (!spotId || !db) return;
    const imagesRef = collection(db, 'spots', spotId, 'images');
    const q = query(imagesRef, orderBy('uploadedAt', 'desc'));
    imagesUnsubscribeRef.current = onSnapshot(q, (snapshot) => {
      setSpotImages(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.error('Images snapshot error:', err);
      setSpotImages([]);
    });
    return () => {
      if (imagesUnsubscribeRef.current) {
        imagesUnsubscribeRef.current();
        imagesUnsubscribeRef.current = null;
      }
    };
  }, [spotId, db]);

  // Real-time comments subcollection
  useEffect(() => {
    if (!spotId || !db) return;
    const commentsRef = collection(db, 'spots', spotId, 'comments');
    const q = query(commentsRef, orderBy('createdAt', 'desc'));
    commentsUnsubscribeRef.current = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.error('Comments snapshot error:', err);
      setComments([]);
    });
    return () => {
      if (commentsUnsubscribeRef.current) {
        commentsUnsubscribeRef.current();
        commentsUnsubscribeRef.current = null;
      }
    };
  }, [spotId, db]);

  const averageRating =
    comments.length > 0
      ? comments.reduce((sum, c) => sum + (c.rating || 0), 0) / comments.length
      : 0;
  const totalReviews = comments.length;

  const handleSubmitReview = async () => {
    const currentUser = auth?.currentUser;
    if (!currentUser || !isAuthenticated) {
      Alert.alert('Sign in required', 'Please sign in to leave a review.');
      return;
    }
    if (newRating < 1 || newRating > 5) {
      Alert.alert('Select a rating', 'Please tap 1–5 stars before submitting.');
      return;
    }
    const text = newCommentText.trim();
    if (!text) {
      Alert.alert('Comment required', 'Please write a comment.');
      return;
    }
    if (!db || !spotId) return;

    setSubmitting(true);
    try {
      const commentsRef = collection(db, 'spots', spotId, 'comments');
      const userName = user?.email?.split('@')[0] || 'User';
      await addDoc(commentsRef, {
        text,
        userId: currentUser.uid,
        userName,
        rating: newRating,
        createdAt: serverTimestamp(),
      });
      setNewCommentText('');
      setNewRating(0);
    } catch (error) {
      console.error('Submit comment error:', error);
      Alert.alert('Error', 'Could not post review. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = (comment) => {
    if (auth?.currentUser?.uid !== comment.userId) return;
    Alert.alert(
      'Delete review',
      'Remove this review?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'spots', spotId, 'comments', comment.id));
            } catch (e) {
              console.error('Delete comment error:', e);
              Alert.alert('Error', 'Could not delete review.');
            }
          },
        },
      ]
    );
  };

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return '';
    const d = timestamp.toDate();
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading || !spot) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ACCENT_LIGHT} />
        <Text style={styles.loadingText}>{loading ? 'Loading...' : 'Spot not found'}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Image gallery at top */}
        <View style={styles.galleryCard}>
          <Text style={styles.sectionHeader}>Photos</Text>
          {spotImages.length === 0 ? (
            <View style={styles.galleryPlaceholder}>
              <Ionicons name="images-outline" size={48} color={TEXT_MUTED} />
              <Text style={styles.galleryPlaceholderText}>No photos yet</Text>
            </View>
          ) : (
            <FlatList
              data={spotImages}
              keyExtractor={(item) => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryScroll}
              renderItem={renderGalleryItem}
              initialNumToRender={6}
              maxToRenderPerBatch={4}
              windowSize={5}
            />
          )}
        </View>

        {/* Spot info card */}
        <View style={styles.card}>
          <View style={styles.spotTitleRow}>
            <Text style={styles.sectionHeader}>{spot.title}</Text>
            <View style={[styles.statusBadge, spotStatus === 'open' && styles.statusOpen, spotStatus === 'closed' && styles.statusClosed, spotStatus === 'no-hours' && styles.statusNoHours]}>
              <Ionicons
                name={spotStatus === 'open' ? 'checkmark-circle' : spotStatus === 'closed' ? 'close-circle' : 'time'}
                size={16}
                color="#fff"
              />
              <Text style={styles.statusBadgeText}>
                {spotStatus === 'open' ? 'Open' : spotStatus === 'closed' ? 'Closed' : 'No hours'}
              </Text>
            </View>
          </View>
          {(spot.openingTime != null || spot.closingTime != null) && (
            <Text style={styles.hoursText}>
              Hours: {spot.openingTime ?? '–'} – {spot.closingTime ?? '–'}
            </Text>
          )}
          {spot.address && (
            <View style={styles.addressRow}>
              <Ionicons name="location" size={16} color={ACCENT_LIGHT} />
              <Text style={styles.addressText}>{spot.address}</Text>
            </View>
          )}
          <Text style={styles.description}>{spot.description}</Text>
          {spot.username && (
            <Text style={styles.spotUser}>Posted by {spot.username}</Text>
          )}
        </View>

        {/* Average rating & total reviews */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Rating & reviews</Text>
          <View style={styles.ratingSummaryRow}>
            <StarRating value={Math.round(averageRating)} size={24} editable={false} />
            <Text style={styles.averageText}>
              {totalReviews === 0
                ? 'No reviews yet'
                : `${averageRating.toFixed(1)} (${totalReviews} ${totalReviews === 1 ? 'review' : 'reviews'})`}
            </Text>
          </View>
        </View>

        {/* Add review (stars + comment) */}
        {isAuthenticated && (
          <View style={styles.card}>
            <Text style={styles.sectionHeader}>Your review</Text>
            <Text style={styles.inputLabel}>Rating (required)</Text>
            <StarRating value={newRating} editable onSelect={setNewRating} />
            <Text style={styles.inputLabel}>Comment</Text>
            <TextInput
              style={styles.commentInput}
              placeholder="Write your review..."
              placeholderTextColor="rgba(255,255,255,0.5)"
              value={newCommentText}
              onChangeText={setNewCommentText}
              multiline
              numberOfLines={3}
            />
            <TouchableOpacity
              style={[
                styles.submitButton,
                (newRating < 1 || !newCommentText.trim() || submitting) && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmitReview}
              disabled={newRating < 1 || !newCommentText.trim() || submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={TEXT_WHITE} />
              ) : (
                <Text style={styles.submitButtonText}>Submit review</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Comments list */}
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Reviews ({comments.length})</Text>
          {comments.length === 0 ? (
            <Text style={styles.emptyComments}>No reviews yet. Be the first!</Text>
          ) : (
            comments.map((c) => {
              const isOwn = auth?.currentUser?.uid === c.userId;
              return (
                <View key={c.id} style={styles.commentCard}>
                  <View style={styles.commentHeader}>
                    <Text style={styles.commentUserName}>{c.userName || 'User'}</Text>
                    <View style={styles.commentMeta}>
                      <StarRating value={c.rating || 0} size={14} editable={false} />
                      <Text style={styles.commentDate}>{formatDate(c.createdAt)}</Text>
                    </View>
                  </View>
                  <Text style={styles.commentText}>{c.text}</Text>
                  {isOwn && (
                    <TouchableOpacity
                      style={styles.deleteCommentButton}
                      onPress={() => handleDeleteComment(c)}
                    >
                      <Ionicons name="trash-outline" size={16} color="#e74c3c" />
                      <Text style={styles.deleteCommentText}>Delete</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Full-screen image viewer: swipe, pinch-zoom, index, close */}
      <ImageViewing
        images={viewerImages}
        imageIndex={selectedImageIndex}
        visible={isViewerVisible}
        onRequestClose={() => setIsViewerVisible(false)}
        onImageIndexChange={setSelectedImageIndex}
        backgroundColor={VIEWER_BG}
        animationType="fade"
        HeaderComponent={({ imageIndex }) => (
          <View style={styles.viewerHeader}>
            <TouchableOpacity
              style={styles.viewerCloseButton}
              onPress={() => setIsViewerVisible(false)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="close" size={28} color={TEXT_WHITE} />
            </TouchableOpacity>
            <Text style={styles.viewerIndexText}>
              {viewerImages.length > 0 ? `${imageIndex + 1}/${viewerImages.length}` : ''}
            </Text>
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_PURPLE,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: DARK_PURPLE,
  },
  loadingText: {
    color: TEXT_WHITE,
    marginTop: 10,
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  spotTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: 'bold',
    color: TEXT_WHITE,
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  statusOpen: {
    backgroundColor: '#22c55e',
  },
  statusClosed: {
    backgroundColor: '#ef4444',
  },
  statusNoHours: {
    backgroundColor: '#6B46C1',
  },
  statusBadgeText: {
    color: TEXT_WHITE,
    fontSize: 14,
    fontWeight: '600',
  },
  hoursText: {
    color: TEXT_MUTED,
    fontSize: 14,
    marginBottom: 8,
  },
  galleryCard: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  galleryScroll: {
    flexDirection: 'row',
    gap: 10,
  },
  galleryImage: {
    width: 160,
    height: 160,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  galleryPlaceholder: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryPlaceholderText: {
    color: TEXT_MUTED,
    fontSize: 14,
    marginTop: 8,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  addressText: {
    color: TEXT_MUTED,
    fontSize: 14,
    marginLeft: 6,
    flex: 1,
  },
  description: {
    color: TEXT_MUTED,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  spotUser: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontStyle: 'italic',
  },
  ratingSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  averageText: {
    color: TEXT_MUTED,
    fontSize: 16,
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  starTouch: {
    padding: 4,
  },
  inputLabel: {
    color: TEXT_MUTED,
    fontSize: 14,
    marginBottom: 6,
    marginTop: 8,
  },
  commentInput: {
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 12,
    padding: 12,
    color: TEXT_WHITE,
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  submitButtonDisabled: {
    backgroundColor: 'rgba(157, 78, 221, 0.4)',
  },
  submitButtonText: {
    color: TEXT_WHITE,
    fontSize: 16,
    fontWeight: '600',
  },
  emptyComments: {
    color: TEXT_MUTED,
    fontSize: 14,
    fontStyle: 'italic',
  },
  commentCard: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  commentUserName: {
    color: ACCENT_LIGHT,
    fontSize: 15,
    fontWeight: '600',
  },
  commentMeta: {
    alignItems: 'flex-end',
  },
  commentDate: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 4,
  },
  commentText: {
    color: TEXT_MUTED,
    fontSize: 14,
    lineHeight: 20,
  },
  deleteCommentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    alignSelf: 'flex-end',
    gap: 4,
  },
  deleteCommentText: {
    color: '#e74c3c',
    fontSize: 13,
  },
  bottomSpacer: {
    height: 24,
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: 'transparent',
  },
  viewerCloseButton: {
    padding: 8,
  },
  viewerIndexText: {
    color: TEXT_WHITE,
    fontSize: 16,
    fontWeight: '600',
  },
});
