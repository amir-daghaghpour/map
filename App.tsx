import React, { useState, useEffect, useCallback } from 'react';
import { Destination, RouteInfo, LatLngExpression, Path } from './types';
import MapModal from './components/MapModal';
import { ChatUI } from './components/ChatUI';
import { getUserLocation, calculateDistance, getRoute, getChatbotResponse } from './services/api';

const LoadingSpinner = () => (
    <div className="flex flex-col items-center justify-center h-16 w-16">
        <div className="w-12 h-12 border-4 border-t-yellow-400 border-gray-600 rounded-full animate-spin"></div>
    </div>
);

const calculatePathDistance = (coordinates: LatLngExpression[]): number => {
    let totalDistance = 0;
    for (let i = 0; i < coordinates.length - 1; i++) {
        totalDistance += calculateDistance(coordinates[i], coordinates[i + 1]);
    }
    return totalDistance;
};

const App: React.FC = () => {
    const [destinations, setDestinations] = useState<Destination[]>([]);
    const [customPaths, setCustomPaths] = useState<Path[]>([]);
    const [userLocation, setUserLocation] = useState<LatLngExpression | null>(null);
    const [selectedDestination, setSelectedDestination] = useState<Destination | null>(null);
    const [route, setRoute] = useState<RouteInfo | null>(null);
    const [loadingMessage, setLoadingMessage] = useState<string | null>('در حال آماده سازی راهنمای هوشمند...');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isBotProcessing, setIsBotProcessing] = useState(false);
    const [isMapVisible, setIsMapVisible] = useState(false);
    const [isFirstPersonView, setIsFirstPersonView] = useState(false);

    const findCustomRoute = useCallback((start: LatLngExpression, end: Destination, allPaths: Path[]): RouteInfo | null => {
        let bestPath: Path | null = null;
        let minCombinedDistance = Infinity;

        for (const path of allPaths) {
            if (path.coordinates.length < 2) continue;
            
            const pathStart = path.coordinates[0];
            const pathEnd = path.coordinates[path.coordinates.length - 1];
            const destCoords: LatLngExpression = [end.lat, end.lng];

            const dist1 = calculateDistance(start, pathStart) + calculateDistance(destCoords, pathEnd);
            const dist2 = calculateDistance(start, pathEnd) + calculateDistance(destCoords, pathStart);

            if (dist1 < minCombinedDistance) {
                minCombinedDistance = dist1;
                bestPath = { ...path, coordinates: [...path.coordinates] };
            }
            if (dist2 < minCombinedDistance) {
                minCombinedDistance = dist2;
                bestPath = { ...path, coordinates: [...path.coordinates].reverse() };
            }
        }
        
        if (bestPath && minCombinedDistance < 250) {
            // FIX: Explicitly type `fullGeometry` as `LatLngExpression[]` to prevent TypeScript from inferring it as `number[][]`.
            const fullGeometry: LatLngExpression[] = [start, ...bestPath.coordinates, [end.lat, end.lng]];
            const totalDistance = calculatePathDistance(fullGeometry);
            const averageWalkingSpeed = 1.4; // m/s
            return {
                distance: totalDistance,
                duration: totalDistance / averageWalkingSpeed,
                geometry: fullGeometry,
            };
        }
        
        return null;
    }, []);

    const findAndSetRoute = useCallback(async (start: LatLngExpression, end: Destination) => {
        setIsBotProcessing(true); // Show thinking indicator in chat
        setSelectedDestination(end);
        setRoute(null);
        try {
            const customRoute = findCustomRoute(start, end, customPaths);
            if (customRoute) {
                setRoute(customRoute);
            } else {
                const routeInfo = await getRoute(start, [end.lat, end.lng]);
                setRoute(routeInfo);
            }
            setIsMapVisible(true); // Show the map modal
        } catch (err) {
            console.error(err);
            // Don't show map, return error text instead
            return 'متاسفانه امکان مسیریابی در حال حاضر وجود ندارد.';
        } finally {
            setIsBotProcessing(false);
        }
        return null; // Success, no error message
    }, [customPaths, findCustomRoute]);
    
    const handleFindNearest = useCallback(async (type: string): Promise<Destination | null> => {
        if (!userLocation) return null;
        const relevantDestinations = destinations.filter(d => d.type === type);
        if (relevantDestinations.length === 0) return null;

        let closest = relevantDestinations[0];
        let minDistance = calculateDistance(userLocation, [closest.lat, closest.lng]);

        for (let i = 1; i < relevantDestinations.length; i++) {
            const dest = relevantDestinations[i];
            const distance = calculateDistance(userLocation, [dest.lat, dest.lng]);
            if (distance < minDistance) {
                minDistance = distance;
                closest = dest;
            }
        }
        await findAndSetRoute(userLocation, closest);
        return closest;
    }, [userLocation, destinations, findAndSetRoute]);

    const handleGoToDestinationByName = useCallback(async (name: string): Promise<Destination | null> => {
        if (!userLocation) return null;
        
        const target = destinations.find(d => 
            d.name.includes(name) || (d.keywords && d.keywords.some(k => name.includes(k)))
        );

        if (target) {
            await findAndSetRoute(userLocation, target);
            return target;
        }
        return null;
    }, [userLocation, destinations, findAndSetRoute]);

    useEffect(() => {
        const initializeApp = async () => {
            try {
                const [destResponse, pathsResponse] = await Promise.all([
                    fetch('/data/destinations.json'),
                    fetch('/data/paths.json')
                ]);

                if (!destResponse.ok) throw new Error("Failed to load destinations.");
                if (!pathsResponse.ok) throw new Error("Failed to load custom paths.");

                const destData: Destination[] = await destResponse.json();
                const pathsData: Path[] = await pathsResponse.json();
                setDestinations(destData);
                setCustomPaths(pathsData);
                
                setLoadingMessage('در حال دریافت موقعیت مکانی شما...');
                const position = await getUserLocation();
                const location: LatLngExpression = [position.coords.latitude, position.coords.longitude];
                setUserLocation(location);

                const params = new URLSearchParams(window.location.search);
                const findType = params.get('find');
                const destId = params.get('dest');
                
                const findAndSetRouteWithInitialData = async (start: LatLngExpression, end: Destination) => {
                    setSelectedDestination(end);
                    const customRoute = findCustomRoute(start, end, pathsData);
                    if (customRoute) {
                        setRoute(customRoute);
                    } else {
                        const routeInfo = await getRoute(start, [end.lat, end.lng]);
                        setRoute(routeInfo);
                    }
                    setIsMapVisible(true);
                };
                
                if (findType) {
                     const relevantDestinations = destData.filter(d => d.type === findType);
                     if (relevantDestinations.length > 0) {
                         let closest = relevantDestinations[0];
                         let minDistance = calculateDistance(location, [closest.lat, closest.lng]);
                         for (let i = 1; i < relevantDestinations.length; i++) {
                             const dest = relevantDestinations[i];
                             const distance = calculateDistance(location, [dest.lat, dest.lng]);
                             if (distance < minDistance) {
                                 minDistance = distance;
                                 closest = dest;
                             }
                         }
                         await findAndSetRouteWithInitialData(location, closest);
                     }
                } else if (destId) {
                    const destination = destData.find(d => d.id === destId);
                    if (destination) {
                        await findAndSetRouteWithInitialData(location, destination);
                    }
                }
                setLoadingMessage(null);
            } catch (error) {
                console.error("Initialization Error:", error);
                setErrorMessage((error as Error).message || "خطا در راه اندازی برنامه. لطفا دسترسی موقعیت مکانی را بررسی کنید.");
                setLoadingMessage(null);
            }
        };

        initializeApp();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSendMessage = async (message: string): Promise<string | null> => {
        if (!userLocation) {
            return "موقعیت مکانی شما هنوز مشخص نشده است. لطفا کمی صبر کنید یا دسترسی لازم را بدهید.";
        }
        setIsBotProcessing(true);
        try {
            const response = await getChatbotResponse(message, destinations);
            
            // FIX: Add a type guard to ensure `functionCalls` exists on the response object.
            // The `getChatbotResponse` function can return an error object that does not have this property.
            if ('functionCalls' in response && response.functionCalls && response.functionCalls.length > 0) {
                const call = response.functionCalls[0];
                if (call.name === 'findNearestDestination') {
                    const dest = await handleFindNearest(call.args.type);
                    return dest ? `باشه، نزدیکترین ${dest.name} رو برات پیدا کردم. نقشه مسیر رو ببین.` : `متاسفانه نتونستم چیزی از نوع ${call.args.type} پیدا کنم.`;
                } else if (call.name === 'getRouteToDestination') {
                    const dest = await handleGoToDestinationByName(call.args.destinationName);
                     return dest ? `مسیر به سمت ${dest.name} روی نقشه مشخص شد.` : `متاسفانه نتونستم ${call.args.destinationName} رو پیدا کنم.`;
                }
            }
            return response.text;
        } catch (error) {
            console.error("Chatbot Error:", error);
            return "مشکلی پیش آمد، لطفا دوباره تلاش کنید.";
        } finally {
            setIsBotProcessing(false);
        }
    };

    const handleCloseMap = () => {
        setIsMapVisible(false);
        setSelectedDestination(null);
        setRoute(null);
        setIsFirstPersonView(false); // Reset FPV on close
    };

    const handleToggleFirstPersonView = () => {
        setIsFirstPersonView(prev => !prev);
    };

    if (loadingMessage) {
        return (
            <div className="flex flex-col items-center justify-center h-screen bg-gray-900 text-white">
                <LoadingSpinner />
                <p className="mt-4 text-lg text-center px-4">{loadingMessage}</p>
            </div>
        );
    }

    if (errorMessage) {
        return (
            <div className="flex flex-col items-center justify-center h-screen bg-red-900 text-white p-4 text-center">
                <h2 className="text-2xl font-bold mb-4">خطا</h2>
                <p>{errorMessage}</p>
                <button onClick={() => window.location.reload()} className="mt-6 bg-white text-red-900 font-bold py-2 px-4 rounded-lg">
                    تلاش مجدد
                </button>
            </div>
        );
    }
    
    return (
        <div className="h-screen w-screen relative bg-gray-800">
            <ChatUI 
                onSendMessage={handleSendMessage}
                isProcessing={isBotProcessing}
            />
            <MapModal
                isOpen={isMapVisible}
                onClose={handleCloseMap}
                userLocation={userLocation} 
                destinations={destinations}
                selectedDestination={selectedDestination}
                route={route}
                customPaths={customPaths}
                isFirstPersonView={isFirstPersonView}
                onToggleFirstPersonView={handleToggleFirstPersonView}
            />
        </div>
    );
};

export default App;