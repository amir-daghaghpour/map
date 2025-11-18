import { GoogleGenAI, FunctionDeclaration, Type } from "@google/genai";
import { Destination, RouteInfo, LatLngExpression } from '../types';

// --- GEOLOCATION & MATH SERVICE ---

export const getUserLocation = (): Promise<GeolocationPosition> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      return reject(new Error("مرورگر شما از موقعیت‌یابی پشتیبانی نمی‌کند."));
    }

    const options = {
      enableHighAccuracy: true,
      timeout: 30000, // Increased timeout to 30 seconds for better resilience
      maximumAge: 0,
    };

    let watchId: number;
    let bestPosition: GeolocationPosition | null = null;

    // Failsafe timeout to resolve with the best position found so far, or reject if none.
    const overallTimeout = setTimeout(() => {
      navigator.geolocation.clearWatch(watchId);
      if (bestPosition) {
        resolve(bestPosition);
      } else {
        reject(new Error("پیدا کردن موقعیت مکانی دقیق زمان زیادی برد. لطفا از فعال بودن GPS و قرار داشتن در فضای باز اطمینان حاصل کنید."));
      }
    }, options.timeout);

    watchId = navigator.geolocation.watchPosition(
      (position) => {
        // Store the most accurate position found so far
        if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) {
            bestPosition = position;
        }

        // If we get a highly accurate position, resolve immediately.
        if (position.coords.accuracy < 50) {
          clearTimeout(overallTimeout);
          navigator.geolocation.clearWatch(watchId);
          resolve(position);
        }
      },
      (error) => {
        clearTimeout(overallTimeout);
        navigator.geolocation.clearWatch(watchId);
        
        // If we have a position, even with an error, prefer to use it.
        if (bestPosition) {
            resolve(bestPosition);
            return;
        }

        let message = "خطا در دریافت موقعیت مکانی.";
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message = "شما اجازه دسترسی به موقعیت مکانی را ندادید.";
            break;
          case error.POSITION_UNAVAILABLE:
            message = "اطلاعات موقعیت مکانی در دسترس نیست. GPS را بررسی کنید.";
            break;
          case error.TIMEOUT:
            message = "زمان درخواست موقعیت مکانی به پایان رسید.";
            break;
        }
        reject(new Error(message));
      },
      options
    );
  });
};


export const calculateDistance = (pos1: LatLngExpression, pos2: LatLngExpression): number => {
  const R = 6371e3; // metres
  const φ1 = pos1[0] * Math.PI / 180;
  const φ2 = pos2[0] * Math.PI / 180;
  const Δφ = (pos2[0] - pos1[0]) * Math.PI / 180;
  const Δλ = (pos2[1] - pos1[1]) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in metres
};

// --- ROUTING SERVICE (OSRM) ---

export const getRoute = async (start: LatLngExpression, end: LatLngExpression): Promise<RouteInfo> => {
    const url = `https://router.project-osrm.org/route/v1/foot/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error('Failed to fetch route from OSRM');
    }
    const data = await response.json();
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
        throw new Error('No route found');
    }
    const route = data.routes[0];
    const geometry = route.geometry.coordinates.map((coord: [number, number]) => [coord[1], coord[0]]); // OSRM is lng,lat
    return {
        distance: route.distance,
        duration: route.duration,
        geometry,
    };
};

// --- GEMINI AI SERVICE ---

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

const findNearestDestinationTool: FunctionDeclaration = {
  name: 'findNearestDestination',
  parameters: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        description: 'The type of place to find. Examples: "wc", "food", "mosque", "booth", "parking".',
      },
    },
    required: ['type'],
  },
  description: 'Finds the nearest point of interest of a given type.',
};

const getRouteToDestinationTool: FunctionDeclaration = {
  name: 'getRouteToDestination',
  parameters: {
    type: Type.OBJECT,
    properties: {
      destinationName: {
        type: Type.STRING,
        description: 'The name or part of the name of the destination.',
      },
    },
    required: ['destinationName'],
  },
  description: 'Gets a route to a specific destination by its name.',
};


export const getChatbotResponse = async (prompt: string, destinations: Destination[]) => {
  try {
    const destinationNames = destinations.map(d => d.name).join(', ');
    const destinationTypes = [...new Set(destinations.map(d => d.type))].join(', ');
    
    const systemInstruction = `You are a helpful event guide.
    Your primary goal is to help users navigate the event area.
    Use the available tools to answer their questions.
    Do not make up locations.
    Available destination names are: ${destinationNames}.
    Available destination types are: ${destinationTypes}.
    The user is Persian (Farsi) speaking, so keep your text responses in Persian, but tool calls must be in English.
    If the user asks a general question, provide a friendly Persian response.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [{ text: prompt }] },
        config: {
            systemInstruction,
            tools: [{ functionDeclarations: [findNearestDestinationTool, getRouteToDestinationTool] }],
        },
    });

    return response;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    return { text: "متاسفانه مشکلی در ارتباط با هوش مصنوعی پیش آمده است." };
  }
};