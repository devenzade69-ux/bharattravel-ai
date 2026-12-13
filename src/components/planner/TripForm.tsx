import React, { useState } from 'react';
import { BudgetLevel, FoodPreference, InterestType, TravelType, TripFormInputs } from '../../types/trip';

interface TripFormProps {
  onGenerate: (inputs: TripFormInputs) => void;
  loading: boolean;
}

const B_LEVELS: BudgetLevel[] = ['Low', 'Medium', 'High'];

const TRAVEL_TYPES: { label: string; value: TravelType; icon: string }[] = [
  { label: 'Solo', value: 'Solo', icon: 'person' },
  { label: 'Family', value: 'Family', icon: 'family_restroom' },
  { label: 'Friends', value: 'Friends', icon: 'group' },
  { label: 'Couple', value: 'Couple', icon: 'favorite' },
];

const INTEREST_LIST: InterestType[] = [
  'Adventure',
  'Nature',
  'Food',
  'History',
  'Shopping',
  'Beaches',
  'Spiritual',
];

const FOOD_PREFERENCES: FoodPreference[] = [
  'Any',
  'Vegetarian',
  'Non-Vegetarian',
  'Vegan',
  'Jain',
];

export const TripForm: React.FC<TripFormProps> = ({ onGenerate, loading }) => {
  const [destination, setDestination] = useState('Udaipur, Rajasthan');
  const [daysInput, setDaysInput] = useState<string>('3');
  const [budget, setBudget] = useState<BudgetLevel>('Medium');
  const [travelType, setTravelType] = useState<TravelType>('Solo');
  const [interests, setInterests] = useState<InterestType[]>(['History', 'Food']);
  const [foodPreference, setFoodPreference] = useState<FoodPreference>('Any');
  const [validationError, setValidationError] = useState<string | null>(null);

  const toggleInterest = (interest: InterestType) => {
    if (interests.includes(interest)) {
      setInterests(interests.filter((i) => i !== interest));
    } else {
      setInterests([...interests, interest]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!destination.trim()) {
      setValidationError('Please enter a destination in India.');
      return;
    }

    const parsedDays = parseInt(daysInput, 10);
    if (isNaN(parsedDays) || parsedDays < 1 || parsedDays > 30) {
      setValidationError('Number of days must be between 1 and 30.');
      return;
    }

    if (!budget) {
      setValidationError('Please select a budget level.');
      return;
    }

    if (!travelType) {
      setValidationError('Please select a travel type.');
      return;
    }

    onGenerate({
      destination: destination.trim(),
      days: parsedDays,
      budget,
      travelType,
      interests,
      foodPreference,
    });
  };

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-card p-6 custom-shadow sticky top-24">
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-headline-md text-headline-md text-on-surface font-bold">
          Trip Parameters
        </h2>
        <span className="material-symbols-outlined text-primary text-2xl" data-icon="tune">
          tune
        </span>
      </div>

      {validationError && (
        <div className="mb-6 p-3 bg-error-container text-on-error-container text-body-sm rounded-xl flex items-center gap-2">
          <span className="material-symbols-outlined text-error text-lg" data-icon="error">
            error
          </span>
          <span>{validationError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Destination Field */}
        <div className="space-y-2">
          <label htmlFor="trip-destination" className="block font-label-lg text-label-lg text-on-surface-variant font-semibold">
            Destination in India *
          </label>
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors" data-icon="location_on">
              location_on
            </span>
            <input
              id="trip-destination"
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Udaipur, Goa, Manali, Varanasi"
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all font-body-md text-body-md bg-transparent"
            />
          </div>
        </div>

        {/* Duration (Days) */}
        <div className="space-y-2">
          <label htmlFor="trip-days" className="block font-label-lg text-label-lg text-on-surface-variant font-semibold">
            Duration (1 - 30 Days) *
          </label>
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary transition-colors" data-icon="calendar_today">
              calendar_today
            </span>
            <input
              id="trip-days"
              type="number"
              min={1}
              max={30}
              required
              value={daysInput}
              onChange={(e) => setDaysInput(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(daysInput, 10);
                if (isNaN(parsed) || parsed < 1) setDaysInput('1');
                else if (parsed > 30) setDaysInput('30');
                else setDaysInput(String(parsed));
              }}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all font-body-md text-body-md bg-transparent"
            />
          </div>
        </div>

        {/* Budget Selector */}
        <div className="space-y-2">
          <label className="block font-label-lg text-label-lg text-on-surface-variant font-semibold">
            Budget Tier *
          </label>
          <div className="grid grid-cols-3 gap-2">
            {B_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setBudget(level)}
                className={`py-2.5 px-3 rounded-xl border font-label-lg text-label-lg transition-all cursor-pointer text-center ${
                  budget === level
                    ? 'border-primary bg-secondary-container text-primary font-bold shadow-sm'
                    : 'border-outline-variant text-on-surface-variant hover:border-primary'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Travel Type Chips */}
        <div className="space-y-2">
          <label className="block font-label-lg text-label-lg text-on-surface-variant font-semibold">
            Travel Type *
          </label>
          <div className="grid grid-cols-2 gap-2">
            {TRAVEL_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => setTravelType(type.value)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border font-label-lg text-label-lg transition-all cursor-pointer ${
                  travelType === type.value
                    ? 'border-primary bg-secondary-container text-primary font-bold shadow-sm'
                    : 'border-outline-variant text-on-surface-variant hover:border-primary'
                }`}
              >
                <span className="material-symbols-outlined text-lg" data-icon={type.icon}>
                  {type.icon}
                </span>
                <span>{type.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Interests Multi-select Chips */}
        <div className="space-y-2">
          <label className="block font-label-lg text-label-lg text-on-surface-variant font-semibold">
            Interests (Select multiple)
          </label>
          <div className="flex flex-wrap gap-2">
            {INTEREST_LIST.map((interest) => {
              const selected = interests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleInterest(interest)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    selected
                      ? 'bg-primary text-white border-primary shadow-sm'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant hover:border-primary'
                  }`}
                >
                  {selected ? '✓ ' : '+ '}
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        {/* Food Preferences */}
        <div className="space-y-2">
          <label className="block font-label-lg text-label-lg text-on-surface-variant font-semibold">
            Food Preference
          </label>
          <div className="flex flex-wrap gap-2">
            {FOOD_PREFERENCES.map((pref) => {
              const selected = foodPreference === pref;
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => setFoodPreference(pref)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    selected
                      ? 'bg-secondary-container text-primary border-primary font-bold shadow-sm'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant hover:border-primary'
                  }`}
                >
                  {pref}
                </button>
              );
            })}
          </div>
        </div>

        {/* Generate Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-14 bg-primary hover:bg-primary-container text-white rounded-xl font-headline-md text-body-lg flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-primary/20 cursor-pointer font-bold disabled:opacity-50 mt-4"
        >
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>Generating Trip...</span>
            </>
          ) : (
            <>
              <span className="material-symbols-outlined" data-icon="auto_awesome">
                auto_awesome
              </span>
              <span>Generate Trip</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
