import Modal from '../common/Modal';
import QrScannerView from './QrScannerView';

export default function QrAttendanceScannerModal({
  isOpen,
  onClose,
  eventId,
  eventTitle,
  selectedDay,
  isDaily,
  onMarked,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scan QR for Attendance"
      subtitle={`${eventTitle || 'Event'} • ${isDaily ? `Day ${selectedDay}` : 'Check-in'}`}
      maxWidth="max-w-lg"
    >
      <QrScannerView
        eventId={eventId}
        selectedDay={selectedDay}
        active={isOpen}
        onMarked={onMarked}
      />
    </Modal>
  );
}
