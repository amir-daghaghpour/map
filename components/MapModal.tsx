import React from 'react';
import { Destination, RouteInfo, LatLngExpression, Path } from '../types';
import MapComponent from './MapComponent';

interface MapModalProps {
  isOpen: boolean;
  onClose: () => void;
  userLocation: LatLngExpression | null;
  destinations: Destination[];
  selectedDestination: Destination | null;
  route: RouteInfo | null;
  customPaths: Path[];
  isFirstPersonView: boolean;
  onToggleFirstPersonView: () => void;
}

const CloseIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);

const TargetIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>
);

const formatDistance = (meters: number) => {
    if (meters < 1000) return `${Math.round(meters)} متر`;
    return `${(meters / 1000).toFixed(1)} کیلومتر`;
};

const formatDuration = (seconds: number) => {
    const minutes = Math.ceil(seconds / 60);
    return `${minutes} دقیقه پیاده روی`;
};

const MapModal: React.FC<MapModalProps> = ({ isOpen, onClose, isFirstPersonView, onToggleFirstPersonView, ...mapProps }) => {
  if (!isOpen) return null;

  const handleToggleFPV = async () => {
    // For iOS 13+
    if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        try {
            const permissionState = await (DeviceOrientationEvent as any).requestPermission();
            if (permissionState === 'granted') {
                onToggleFirstPersonView();
            } else {
                alert("برای استفاده از قطب‌نما، لطفا دسترسی به سنسورهای حرکتی را بدهید.");
            }
        } catch (error) {
            console.error("Permission for device orientation was denied.", error);
        }
    } else {
        // For Android and other browsers
        onToggleFirstPersonView();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-40 bg-gray-900 bg-opacity-70 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-300"
      onClick={onClose}
    >
      <div 
        className="bg-gray-800 rounded-2xl shadow-2xl w-full h-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()} // Prevent closing when clicking inside modal
      >
        <div className="flex justify-between items-center p-3 bg-gray-700">
            <h2 className="text-lg font-bold text-white">نقشه مسیر</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-white">
                <CloseIcon />
            </button>
        </div>

        <div className="flex-grow relative">
          <MapComponent 
            {...mapProps} 
            isFirstPersonView={isFirstPersonView}
            setIsFirstPersonView={(isFPV) => { if (!isFPV) onToggleFirstPersonView(); }}
          />
           <button 
                onClick={handleToggleFPV}
                className={`absolute bottom-4 right-4 z-20 p-3 rounded-full shadow-lg text-gray-900 transition-colors ${isFirstPersonView ? 'bg-yellow-400' : 'bg-white'}`}
                aria-label="Toggle First Person View"
            >
                <TargetIcon />
            </button>
        </div>
        
        {mapProps.selectedDestination && mapProps.route && (
            <div className="bg-gray-700 p-4">
                <h3 className="text-lg font-bold text-yellow-400">{mapProps.selectedDestination.name}</h3>
                <div className="flex justify-between items-center mt-2 text-gray-300">
                    <p>{formatDistance(mapProps.route.distance)}</p>
                    <p>{formatDuration(mapProps.route.duration)}</p>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default MapModal;