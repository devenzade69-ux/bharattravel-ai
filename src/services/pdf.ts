import { jsPDF } from 'jspdf';
import { GeneratedTrip } from '../types/trip';

/**
 * jsPDF standard Helvetica uses WinAnsi encoding which lacks the ₹ (U+20B9) glyph.
 * Normalize ₹ and unsupported unicode symbols so downloaded PDFs render cleanly.
 */
const safePdfText = (value: string | undefined | null): string => {
  if (!value) return '';
  return String(value)
    .replace(/₹\s*/g, 'Rs. ')
    .replace(/[•–—]/g, (m) => (m === '•' ? '-' : '-'))
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
};

/**
 * Generate and download a clean, structured PDF itinerary using jsPDF
 */
export const downloadTripPdf = (trip: GeneratedTrip): void => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const maxContentWidth = pageWidth - margin * 2;
  let y = 20;

  const primaryColor = '#00458d';
  const textColor = '#191c1d';
  const secondaryTextColor = '#52606d';

  const checkNewPage = (neededSpace: number = 15) => {
    if (y + neededSpace >= pageHeight - 15) {
      doc.addPage();
      y = 20;
    }
  };

  const writeWrapped = (text: string, x: number, width: number, lineHeight = 5) => {
    const lines = doc.splitTextToSize(safePdfText(text), width);
    checkNewPage(lines.length * lineHeight + 2);
    doc.text(lines, x, y);
    y += lines.length * lineHeight;
  };

  // Header Banner
  doc.setFillColor(0, 69, 141);
  doc.rect(0, 0, pageWidth, 30, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('BharatTravel AI - Trip Itinerary', margin, 20);

  y = 40;

  // Trip Title & Basic Info
  doc.setTextColor(primaryColor);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  writeWrapped(`Destination: ${trip.destination}`, margin, maxContentWidth, 7);
  y += 2;

  doc.setTextColor(textColor);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'normal');
  const foodPart = trip.foodPreference && trip.foodPreference !== 'Any' ? `  |  Food: ${trip.foodPreference}` : '';
  writeWrapped(
    `Duration: ${trip.days} Days  |  Budget: ${trip.budget}  |  Travel Type: ${trip.travelType}${foodPart}`,
    margin,
    maxContentWidth,
    5.5
  );

  if (trip.bestTimeToVisit) {
    writeWrapped(`Best Season to Visit: ${trip.bestTimeToVisit}`, margin, maxContentWidth, 5.5);
  }

  if (trip.overallEstimatedBudget) {
    writeWrapped(`Overall Estimated Budget: ${trip.overallEstimatedBudget}`, margin, maxContentWidth, 5.5);
  }

  if (trip.notes) {
    writeWrapped(`Personal Notes: ${trip.notes}`, margin, maxContentWidth, 5.5);
  }

  // Divider Line
  y += 3;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Weather Information (if present)
  if (trip.weather) {
    checkNewPage(25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(primaryColor);
    doc.text('Destination Weather', margin, y);
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(textColor);
    const condStr = trip.weather.weatherDescription || trip.weather.weatherCondition || 'Clear';
    writeWrapped(`Temperature: ${trip.weather.temperature}°C  |  Condition: ${condStr}`, margin, maxContentWidth, 5);
    writeWrapped(`Humidity: ${trip.weather.humidity}%  |  Wind Speed: ${trip.weather.windSpeed} km/h`, margin, maxContentWidth, 5);
    y += 5;
  }

  // Recommended Hotels
  if (trip.recommendedHotels && trip.recommendedHotels.length > 0) {
    checkNewPage(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(primaryColor);
    doc.text('Recommended Stays', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(textColor);
    trip.recommendedHotels.forEach((h) => {
      writeWrapped(`- ${h.name} (${h.address}) - ${h.pricePerNight}`, margin + 2, maxContentWidth - 2, 4.5);
    });
    y += 5;
  }

  // Day-wise Itinerary
  checkNewPage(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(primaryColor);
  doc.text('Day-Wise Detailed Itinerary', margin, y);
  y += 8;

  (trip.itinerary || []).forEach((dayData) => {
    checkNewPage(35);

    const headerLabel = safePdfText(`Day ${dayData.day}: ${dayData.title}`);
    const headerLines = doc.splitTextToSize(headerLabel, maxContentWidth - 6);
    const boxHeight = Math.max(8, headerLines.length * 5.5 + 3);

    doc.setFillColor(237, 238, 239);
    doc.rect(margin, y, maxContentWidth, boxHeight, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(primaryColor);
    doc.text(headerLines, margin + 3, y + 5.5);
    y += boxHeight + 3;

    if (dayData.estimatedDailyBudget) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(secondaryTextColor);
      writeWrapped(`Estimated Daily Budget: ${dayData.estimatedDailyBudget}`, margin + 2, maxContentWidth - 2, 4.5);
      y += 1;
    }

    const slots = [
      { label: 'Morning', slot: dayData.morning },
      { label: 'Afternoon', slot: dayData.afternoon },
      { label: 'Evening', slot: dayData.evening },
    ];

    slots.forEach(({ label, slot }) => {
      if (slot && (slot.title || slot.description)) {
        checkNewPage(18);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(secondaryTextColor);
        writeWrapped(`- ${label}: ${slot.title || ''}`, margin + 4, maxContentWidth - 4, 5);

        if (slot.description) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(textColor);
          writeWrapped(slot.description, margin + 8, maxContentWidth - 8, 4.5);
        }

        if (slot.placesToVisit && slot.placesToVisit.length > 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8.5);
          doc.setTextColor(secondaryTextColor);
          writeWrapped(`Places: ${slot.placesToVisit.join(', ')}`, margin + 8, maxContentWidth - 8, 4.2);
        }

        if (slot.recommendedFood) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8.5);
          doc.setTextColor(secondaryTextColor);
          writeWrapped(`Food: ${slot.recommendedFood}`, margin + 8, maxContentWidth - 8, 4.2);
        }
        y += 2;
      }
    });

    if (dayData.foodRecommendations && dayData.foodRecommendations.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(primaryColor);
      writeWrapped(`Must-Try Local Food: ${dayData.foodRecommendations.join(', ')}`, margin + 4, maxContentWidth - 4, 4.5);
    }

    y += 4;
  });

  // Travel Tips
  if (trip.travelTips && trip.travelTips.length > 0) {
    checkNewPage(25);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(primaryColor);
    doc.text('Essential Travel Tips', margin, y);
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(textColor);

    trip.travelTips.forEach((tip) => {
      writeWrapped(`- ${tip}`, margin, maxContentWidth, 4.5);
      y += 1.5;
    });
  }

  // Footer on last page
  checkNewPage(15);
  y += 10;
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text('Generated by BharatTravel AI - Effortless AI Trip Planning for India', pageWidth / 2, y, { align: 'center' });

  const filename = `${trip.destination.toLowerCase().replace(/[^a-z0-9]/g, '_')}_itinerary.pdf`;
  doc.save(filename);
};
