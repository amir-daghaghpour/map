import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, useMap, useMapEvents, Popup } from 'react-leaflet';
import L from 'leaflet';
import { Destination, RouteInfo, LatLngExpression, Path } from '../types';

const userIcon = new L.DivIcon({
  html: `<div class="relative flex h-5 w-5">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-5 w-5 bg-blue-500 border-2 border-white"></span>
         </div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const userChevronIcon = new L.DivIcon({
    html: `<div class="bg-blue-500 w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-md">
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="white" class="w-5 h-5 transition-transform duration-200 ease-linear">
               <path d="M12 2L4 22h16L12 2z" transform="rotate(180 12 12)"/>
             </svg>
           </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
});

const destinationIcon = (type: string) => new L.DivIcon({
    html: `<div class="bg-gray-800 text-white rounded-full p-2 border-2 border-yellow-400 shadow-lg">${getIconEmoji(type)}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
});

const getIconEmoji = (type: string) => {
    switch(type) {
        case 'food': return '🍔';
        case 'wc': return '🚻';
        case 'mosque': return '🕌';
        case 'library': return '📚';
        case 'faculty': return '🏫';
        case 'booth': return '🎪';
        case 'gate': return '🚪';
        case 'parking': return '🚗';
        default: return '📍';
    }
};

const DestinationMarker: React.FC<{ destination: Destination }> = ({ destination }) => {
    const [currentImageIndex, setCurrentImageIndex] = useState(0);

    const hasImages = destination.images && destination.images.length > 0;

    const nextImage = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!hasImages) return;
        setCurrentImageIndex((prevIndex) => (prevIndex + 1) % destination.images!.length);
    };

    const prevImage = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!hasImages) return;
        setCurrentImageIndex((prevIndex) => (prevIndex - 1 + destination.images!.length) % destination.images!.length);
    };

    return (
        <Marker position={[destination.lat, destination.lng]} icon={destinationIcon(destination.type)}>
            <Popup minWidth={256}>
                <div className="w-64">
                     {hasImages && (
                        <div className="relative group">
                            <img src={destination.images![currentImageIndex]} alt={destination.name} className="w-full h-32 object-cover" />
                            {destination.images!.length > 1 && (
                                <>
                                    <button onClick={prevImage} className="absolute left-1 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm leading-none opacity-0 group-hover:opacity-100 transition-opacity focus:outline-none">
                                        &#10094;
                                    </button>
                                    <button onClick={nextImage} className="absolute right-1 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm leading-none opacity-0 group-hover:opacity-100 transition-opacity focus:outline-none">
                                        &#10095;
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                    <div className="p-3">
                        <h3 className="font-bold text-base text-gray-900 mb-1">{destination.name}</h3>
                        {destination.description && (
                            <p className="text-sm text-gray-700 mt-1 max-h-24 overflow-y-auto custom-scrollbar" style={{ direction: 'rtl' }}>
                                {destination.description}
                            </p>
                        )}
                    </div>
                </div>
            </Popup>
        </Marker>
    );
};

interface MapUpdaterProps {
  userLocation: LatLngExpression | null;
  selectedDestination: Destination | null;
  route: RouteInfo | null;
  isFirstPersonView: boolean;
}

const MapUpdater: React.FC<MapUpdaterProps> = ({ userLocation, selectedDestination, route, isFirstPersonView }) => {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
      
      if (isFirstPersonView && userLocation) {
        map.flyTo(userLocation, 18);
      } else if (route && userLocation && selectedDestination) {
        const bounds = L.latLngBounds([userLocation, [selectedDestination.lat, selectedDestination.lng]]);
        map.flyToBounds(bounds, { padding: [50, 50] });
      } else if (userLocation) {
        map.flyTo(userLocation, 17);
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [map, userLocation, selectedDestination, route, isFirstPersonView]);
  
  return null;
};

interface UserMarkerProps {
    position: LatLngExpression;
    isFirstPersonView: boolean;
    setIsFirstPersonView: (isFPV: boolean) => void;
}

const UserMarker: React.FC<UserMarkerProps> = ({ position, isFirstPersonView, setIsFirstPersonView }) => {
    const markerRef = useRef<L.Marker | null>(null);
    const map = useMap();

    useMapEvents({
        dragstart: () => {
            if (isFirstPersonView) {
                setIsFirstPersonView(false);
            }
        },
    });

    useEffect(() => {
        if (isFirstPersonView) {
            map.panTo(position, { animate: true, duration: 0.5 });
        }
    }, [position, isFirstPersonView, map]);

    useEffect(() => {
        const handleOrientation = (event: DeviceOrientationEvent) => {
            let heading = 0;
            // For iOS
            if ((event as any).webkitCompassHeading) {
                heading = (event as any).webkitCompassHeading;
            } 
            // Standard
            else if (event.alpha !== null) {
                heading = 360 - event.alpha;
            }
            
            const iconElement = markerRef.current?.getElement()?.querySelector('svg');
            if (iconElement) {
                iconElement.style.transform = `rotate(${heading}deg)`;
            }
        };

        if (isFirstPersonView) {
            window.addEventListener('deviceorientation', handleOrientation);
        }

        return () => {
            window.removeEventListener('deviceorientation', handleOrientation);
            // Reset rotation when exiting FPV
            const iconElement = markerRef.current?.getElement()?.querySelector('svg');
            if (iconElement) {
                iconElement.style.transform = `rotate(0deg)`;
            }
        };
    }, [isFirstPersonView]);

    return (
        <Marker 
            ref={markerRef}
            position={position} 
            icon={isFirstPersonView ? userChevronIcon : userIcon} 
            zIndexOffset={1000}
        />
    );
};


interface MapComponentProps {
  userLocation: LatLngExpression | null;
  destinations: Destination[];
  selectedDestination: Destination | null;
  route: RouteInfo | null;
  customPaths: Path[];
  isFirstPersonView: boolean;
  setIsFirstPersonView: (isFPV: boolean) => void;
}

const MapComponent: React.FC<MapComponentProps> = ({ userLocation, destinations, selectedDestination, route, customPaths, isFirstPersonView, setIsFirstPersonView }) => {
  const EVENT_CENTER: LatLngExpression = [31.8343, 54.3573]; 

  return (
    <MapContainer center={EVENT_CENTER} zoom={17} scrollWheelZoom={true} className="h-full w-full z-0">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      
      {customPaths.map(path => (
        <Polyline 
            key={path.id} 
            positions={path.coordinates} 
            color="#6b7280"
            weight={3} 
            opacity={0.6}
            dashArray="5, 10" 
        />
      ))}

      {destinations.map(dest => (
        <DestinationMarker key={dest.id} destination={dest} />
      ))}
      
      {userLocation && <UserMarker position={userLocation} isFirstPersonView={isFirstPersonView} setIsFirstPersonView={setIsFirstPersonView} />}
      
      {route && <Polyline positions={route.geometry} color="#facc15" weight={5} opacity={0.9} />}

      {selectedDestination && (
        <Marker 
            position={[selectedDestination.lat, selectedDestination.lng]} 
            icon={destinationIcon(selectedDestination.type)} 
            zIndexOffset={500}
        />
      )}
      
      <MapUpdater userLocation={userLocation} selectedDestination={selectedDestination} route={route} isFirstPersonView={isFirstPersonView}/>
    </MapContainer>
  );
};

export default React.memo(MapComponent);