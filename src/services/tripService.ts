import { 
  collection, 
  addDoc, 
  getDocs, 
  getDoc,
  updateDoc,
  deleteDoc, 
  doc, 
  query, 
  where, 
  orderBy 
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { GeneratedTrip } from '../types/trip';

export const TRIPS_COLLECTION = 'trips';

/**
 * Save a generated trip itinerary to Cloud Firestore
 */
export const saveTripToFirestore = async (
  trip: GeneratedTrip, 
  userId: string
): Promise<string> => {
  if (!userId) {
    throw new Error('User must be logged in to save trips.');
  }

  const tripData = {
    userId,
    destination: trip.destination,
    days: trip.days,
    budget: trip.budget,
    travelType: trip.travelType,
    interests: trip.interests || [],
    foodPreference: trip.foodPreference || 'Any',
    itinerary: trip.itinerary,
    weather: trip.weather || null,
    bestTimeToVisit: trip.bestTimeToVisit || 'October to March',
    overallEstimatedBudget: trip.overallEstimatedBudget || '',
    travelTips: trip.travelTips || [],
    recommendedHotels: trip.recommendedHotels || [],
    notes: trip.notes || '',
    createdAt: trip.createdAt || new Date().toISOString()
  };

  const docRef = await addDoc(collection(db, TRIPS_COLLECTION), tripData);
  return docRef.id;
};

const mapDocToTrip = (docSnap: any): GeneratedTrip => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    userId: data.userId,
    destination: data.destination,
    days: data.days,
    budget: data.budget,
    travelType: data.travelType,
    interests: data.interests || [],
    foodPreference: data.foodPreference || 'Any',
    itinerary: data.itinerary || [],
    weather: data.weather || null,
    bestTimeToVisit: data.bestTimeToVisit || '',
    overallEstimatedBudget: data.overallEstimatedBudget || '',
    travelTips: data.travelTips || [],
    recommendedHotels: data.recommendedHotels || [],
    notes: data.notes || '',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt
  };
};

/**
 * Fetch all saved trips for a specific user from Cloud Firestore
 */
export const getUserSavedTrips = async (userId: string): Promise<GeneratedTrip[]> => {
  if (!userId) return [];

  try {
    const q = query(
      collection(db, TRIPS_COLLECTION),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );

    const querySnapshot = await getDocs(q);
    const trips: GeneratedTrip[] = [];
    querySnapshot.forEach((docSnap) => {
      trips.push(mapDocToTrip(docSnap));
    });

    return trips;
  } catch (error) {
    console.warn('Firestore ordered query fell back to client sort:', error);
    const fallbackQuery = query(
      collection(db, TRIPS_COLLECTION),
      where('userId', '==', userId)
    );
    const snapshot = await getDocs(fallbackQuery);
    const trips: GeneratedTrip[] = [];
    snapshot.forEach((docSnap) => {
      trips.push(mapDocToTrip(docSnap));
    });

    return trips.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }
};

/**
 * Update a saved trip in Cloud Firestore (verifying user ownership)
 */
export const updateTripInFirestore = async (
  tripId: string,
  userId: string,
  updates: Partial<GeneratedTrip>
): Promise<void> => {
  if (!tripId || !userId) {
    throw new Error('Missing trip ID or user authentication.');
  }

  const docRef = doc(db, TRIPS_COLLECTION, tripId);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) {
    throw new Error('Trip not found.');
  }
  if (docSnap.data().userId !== userId) {
    throw new Error('Permission denied: You can only edit your own trips.');
  }

  const safeUpdates: Record<string, any> = {
    updatedAt: new Date().toISOString()
  };
  if (typeof updates.destination === 'string') safeUpdates.destination = updates.destination;
  if (updates.budget) safeUpdates.budget = updates.budget;
  if (updates.travelType) safeUpdates.travelType = updates.travelType;
  if (typeof updates.notes === 'string') safeUpdates.notes = updates.notes;
  if (Array.isArray(updates.itinerary)) safeUpdates.itinerary = updates.itinerary;

  await updateDoc(docRef, safeUpdates);
};

/**
 * Delete a saved trip from Cloud Firestore (verifying user ownership)
 */
export const deleteTripFromFirestore = async (tripId: string, userId?: string): Promise<void> => {
  if (!tripId) return;
  const docRef = doc(db, TRIPS_COLLECTION, tripId);
  if (userId) {
    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().userId !== userId) {
      throw new Error('Permission denied: You can only delete your own trips.');
    }
  }
  await deleteDoc(docRef);
};
