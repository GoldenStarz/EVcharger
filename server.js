const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors());

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/evcharging';
const PORT = process.env.PORT || 8081;

const createId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const crypto = require('crypto');

const stationSeed = [
  {
    id: 'station-1',
    name: 'Central City Charging Hub',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    location: 'MG Road',
    address: '123 MG Road, Bengaluru',
    latitude: 12.9756,
    longitude: 77.6066,
    chargingType: 'DC Fast Charge',
    availability: true,
    operatingHours: '24/7',
    contact: '+91-9876543210'
  },
  {
    id: 'station-2',
    name: 'Airport EV Station',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    location: 'Kempegowda Airport',
    address: '456 Airport Road, Bengaluru',
    latitude: 13.1986,
    longitude: 77.7071,
    chargingType: 'AC Level 2',
    availability: true,
    operatingHours: '24/7',
    contact: '+91-9876543211'
  },
  {
    id: 'station-3',
    name: 'Mall Parking Charger',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    location: 'Indiranagar',
    address: '789 100 Feet Road, Indiranagar, Bengaluru',
    latitude: 12.9719,
    longitude: 77.6412,
    chargingType: 'AC Level 2',
    availability: false,
    operatingHours: '10:00 AM - 10:00 PM',
    contact: '+91-9876543212'
  },
  {
    id: 'station-4',
    name: 'Highway Rest Stop',
    state: 'Karnataka',
    district: 'Mysuru',
    city: 'Mysuru',
    location: 'Nanjangud Road',
    address: 'Mile 45, Nanjangud Road, Mysuru',
    latitude: 12.2958,
    longitude: 76.6394,
    chargingType: 'DC Fast Charge',
    availability: true,
    operatingHours: '24/7',
    contact: '+91-9876543213'
  },
  {
    id: 'station-5',
    name: 'Corporate Office Charger',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    location: 'Whitefield',
    address: '321 ITPL Road, Whitefield, Bengaluru',
    latitude: 12.9928,
    longitude: 77.723,
    chargingType: 'AC Level 2',
    availability: true,
    operatingHours: '6:00 AM - 8:00 PM',
    contact: '+91-9876543214'
  },
  {
    id: 'station-6',
    name: 'University Campus Station',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    location: 'Jayanagar',
    address: '654 9th Main Road, Jayanagar, Bengaluru',
    latitude: 12.9259,
    longitude: 77.5937,
    chargingType: 'AC Level 2',
    availability: true,
    operatingHours: '24/7',
    contact: '+91-9876543215'
  }
];

const inMemoryStore = {
  stations: stationSeed.map((station) => ({ ...station, availability: Boolean(station.availability) })),
  bookings: []
};

const storeState = { useMemoryStore: true };

const stationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  state: { type: String, required: true, trim: true },
  district: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  address: { type: String, required: true, trim: true },
  latitude: { type: Number, default: 0 },
  longitude: { type: Number, default: 0 },
  chargingType: { type: String, required: true, trim: true },
  availability: { type: Boolean, required: true, default: true },
  operatingHours: { type: String, required: true, trim: true },
  contact: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now }
});

const bookingSchema = new mongoose.Schema({
  userName: { type: String, required: true, trim: true },
  userEmail: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  vehicleInfo: { type: String, required: true, trim: true },
  stationId: { type: String, required: true, trim: true },
  stationName: { type: String, required: true, trim: true },
  date: { type: String, required: true },
  time: { type: String, required: true },
  durationHours: { type: Number, required: true, min: 1, max: 12 },
  status: { type: String, enum: ['Confirmed', 'Pending', 'Cancelled', 'Completed'], default: 'Confirmed' },
  createdAt: { type: Date, default: Date.now }
});

const Station = mongoose.models.Station || mongoose.model('Station', stationSchema);
const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);

const clone = (value) => JSON.parse(JSON.stringify(value));

const haversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRadians = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const attachDistanceToStation = (station, userLat, userLon) => {
  const latitude = Number(station.latitude ?? station.lat ?? station.locationLat ?? 0);
  const longitude = Number(station.longitude ?? station.lon ?? station.locationLon ?? 0);
  const result = { ...station, latitude, longitude };

  if (Number.isFinite(userLat) && Number.isFinite(userLon) && Number.isFinite(latitude) && Number.isFinite(longitude)) {
    result.distanceKm = Number(haversineDistanceKm(userLat, userLon, latitude, longitude).toFixed(1));
    result.nearby = result.distanceKm <= 20;
  }

  return result;
};

const normalizeStationPayload = (payload = {}) => {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Station payload must be an object.');
  }

  const availability = payload.availability;
  const latitude = Number(payload.latitude ?? payload.lat ?? 0);
  const longitude = Number(payload.longitude ?? payload.lon ?? 0);

  return {
    name: String(payload.name || '').trim(),
    location: String(payload.location || payload.city || '').trim(),
    state: String(payload.state || '').trim(),
    district: String(payload.district || '').trim(),
    city: String(payload.city || '').trim(),
    address: String(payload.address || '').trim(),
    latitude: Number.isFinite(latitude) ? latitude : 0,
    longitude: Number.isFinite(longitude) ? longitude : 0,
    chargingType: String(payload.chargingType || '').trim(),
    availability: availability === true || availability === 'true',
    operatingHours: String(payload.operatingHours || '').trim(),
    contact: String(payload.contact || '').trim()
  };
};

const normalizeBookingPayload = (payload = {}) => {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Booking payload must be an object.');
  }

  const durationHours = Number(payload.durationHours ?? 1);

  return {
    userName: String(payload.userName || '').trim(),
    userEmail: String(payload.userEmail || '').trim(),
    phone: String(payload.phone || '').trim(),
    vehicleInfo: String(payload.vehicleInfo || '').trim(),
    stationId: String(payload.stationId || '').trim(),
    stationName: String(payload.stationName || '').trim(),
    date: String(payload.date || '').trim(),
    time: String(payload.time || '').trim(),
    durationHours: Number.isFinite(durationHours) ? durationHours : 1,
    status: String(payload.status || 'Confirmed').trim() || 'Confirmed'
  };
};

const validateStation = (payload) => {
  const station = normalizeStationPayload(payload);
  const requiredFields = ['name', 'location', 'state', 'district', 'city', 'address', 'chargingType', 'operatingHours', 'contact'];
  const missingFields = requiredFields.filter((key) => !String(station[key] || '').trim());

  if (missingFields.length) {
    throw new Error(`Missing required station fields: ${missingFields.join(', ')}`);
  }

  if (!station.location || !station.state || !station.district || !station.city) {
    throw new Error('Station location, state, district, and city are required.');
  }

  return station;
};

const validateBooking = (payload) => {
  const booking = normalizeBookingPayload(payload);
  const missingFields = ['userName', 'userEmail', 'phone', 'vehicleInfo', 'stationId', 'stationName', 'date', 'time']
    .filter((key) => !String(booking[key] || '').trim());

  if (missingFields.length) {
    throw new Error(`Missing required booking fields: ${missingFields.join(', ')}`);
  }

  if (!Number.isFinite(booking.durationHours) || booking.durationHours < 1 || booking.durationHours > 12) {
    throw new Error('durationHours must be between 1 and 12 hours.');
  }

  return booking;
};

const seedStationsToMongo = async () => {
  const count = await Station.countDocuments();
  if (count === 0) {
    await Station.insertMany(stationSeed.map((station) => ({
      ...station,
      availability: Boolean(station.availability)
    })));
    console.log(`✅ Seeded ${stationSeed.length} default stations into MongoDB`);
  }
};

const connectDatabase = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    storeState.useMemoryStore = false;
    console.log('✅ MongoDB Connected');
    await seedStationsToMongo();
    return true;
  } catch (error) {
    storeState.useMemoryStore = true;
    console.warn('⚠️ MongoDB connection failed. Falling back to in-memory data store:', error.message);
    return false;
  }
};

const stationMatchesQuery = (station, query) => {
  const search = String(query.q || '').trim().toLowerCase();
  const location = String(query.location || '').trim().toLowerCase();
  const chargingType = String(query.chargingType || '').trim().toLowerCase();
  const availability = query.availability;

  const searchableText = `${station.name} ${station.state} ${station.district} ${station.city} ${station.location} ${station.address} ${station.chargingType}`.toLowerCase();

  if (search && !searchableText.includes(search)) {
    return false;
  }

  if (location && station.state.toLowerCase() !== location && station.district.toLowerCase() !== location && station.city.toLowerCase() !== location && station.location.toLowerCase() !== location) {
    return false;
  }

  if (chargingType && station.chargingType.toLowerCase() !== chargingType) {
    return false;
  }

  if (availability !== undefined && availability !== '') {
    const expected = availability === 'true' || availability === true;
    if (Boolean(station.availability) !== expected) {
      return false;
    }
  }

  return true;
};

const findStationById = async (stationId) => {
  if (storeState.useMemoryStore) {
    return inMemoryStore.stations.find((station) => station.id === stationId || station._id?.toString() === stationId) || null;
  }

  try {
    return await Station.findById(stationId).lean();
  } catch (error) {
    return null;
  }
};

const getStations = async (query = {}) => {
  const userLat = Number(query.lat);
  const userLon = Number(query.lon);
  const hasUserLocation = Number.isFinite(userLat) && Number.isFinite(userLon);

  const sortByProximity = (stations) => {
    if (!hasUserLocation) {
      return stations;
    }

    return [...stations].sort((a, b) => {
      const aDistance = haversineDistanceKm(userLat, userLon, Number(a.latitude ?? a.lat ?? 0), Number(a.longitude ?? a.lon ?? 0));
      const bDistance = haversineDistanceKm(userLat, userLon, Number(b.latitude ?? b.lat ?? 0), Number(b.longitude ?? b.lon ?? 0));
      return aDistance - bDistance;
    }).map((station) => attachDistanceToStation(station, userLat, userLon));
  };

  if (storeState.useMemoryStore) {
    const filtered = inMemoryStore.stations.filter((station) => stationMatchesQuery(station, query));
    return sortByProximity(filtered);
  }

  const filter = {};
  if (query.location) {
    filter.$or = [
      { state: query.location },
      { district: query.location },
      { city: query.location },
      { location: query.location }
    ];
  }
  if (query.chargingType) filter.chargingType = query.chargingType;
  if (query.availability !== undefined && query.availability !== '') {
    filter.availability = query.availability === 'true' || query.availability === true;
  }

  if (query.q) {
    const search = query.q.trim();
    const searchFilter = {
      $or: [
        { name: { $regex: search, $options: 'i' } },
        { city: { $regex: search, $options: 'i' } },
        { state: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
        { address: { $regex: search, $options: 'i' } },
        { chargingType: { $regex: search, $options: 'i' } }
      ]
    };
    filter.$and = [searchFilter];
  }

  const stations = await Station.find(filter).lean();
  return sortByProximity(stations);
};

const getBookings = async (query = {}) => {
  if (storeState.useMemoryStore) {
    let bookings = clone(inMemoryStore.bookings);
    if (query.status) {
      bookings = bookings.filter((booking) => booking.status === query.status);
    }
    if (query.stationId) {
      bookings = bookings.filter((booking) => booking.stationId === query.stationId);
    }
    return bookings;
  }

  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.stationId) filter.stationId = query.stationId;
  return Booking.find(filter).lean();
};

const saveBooking = async (booking) => {
  if (storeState.useMemoryStore) {
    const newBooking = { id: createId(), ...booking };
    inMemoryStore.bookings.push(newBooking);
    return newBooking;
  }

  const createdBooking = await Booking.create(booking);
  return createdBooking.toObject();
};

const updateBookingById = async (id, bookingData) => {
  if (storeState.useMemoryStore) {
    const index = inMemoryStore.bookings.findIndex((booking) => booking.id === id || booking._id?.toString() === id);
    if (index === -1) {
      return null;
    }

    inMemoryStore.bookings[index] = { ...inMemoryStore.bookings[index], ...bookingData };
    return inMemoryStore.bookings[index];
  }

  const updatedBooking = await Booking.findByIdAndUpdate(id, bookingData, { new: true, runValidators: true });
  return updatedBooking ? updatedBooking.toObject() : null;
};

const findBookingById = async (id) => {
  if (storeState.useMemoryStore) {
    return inMemoryStore.bookings.find((booking) => booking.id === id || booking._id?.toString() === id) || null;
  }

  try {
    const booking = await Booking.findById(id).lean();
    return booking;
  } catch (error) {
    return null;
  }
};

const deleteBookingById = async (id) => {
  if (storeState.useMemoryStore) {
    const index = inMemoryStore.bookings.findIndex((booking) => booking.id === id || booking._id?.toString() === id);
    if (index === -1) {
      return null;
    }

    const [removed] = inMemoryStore.bookings.splice(index, 1);
    return removed;
  }

  const deletedBooking = await Booking.findByIdAndDelete(id);
  return deletedBooking ? deletedBooking.toObject() : null;
};

const setBookingStatus = async (id, status) => {
  const booking = await findBookingById(id);
  if (!booking) {
    return null;
  }

  const nextStatus = String(status || '').trim();
  if (!['Confirmed', 'Pending', 'Cancelled', 'Completed'].includes(nextStatus)) {
    return { error: 'Invalid booking status.' };
  }

  return updateBookingById(id, { status: nextStatus });
};

app.get('/api', (req, res) => {
  res.json({
    message: 'EV Charging Station Finder API is running.',
    endpoints: [
      '/stations',
      '/stations/:id',
      '/bookings',
      '/bookings/:id',
      '/health'
    ]
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    database: storeState.useMemoryStore ? 'memory' : 'mongodb'
  });
});

app.get('/stations', async (req, res) => {
  try {
    const stations = await getStations(req.query);
    res.json(stations);
  } catch (error) {
    res.status(500).json({ message: 'Unable to fetch stations.', error: error.message });
  }
});

app.get('/stations/:id', async (req, res) => {
  try {
    const station = await findStationById(req.params.id);

    if (!station) {
      return res.status(404).json({ message: 'Station not found.' });
    }

    return res.json(station);
  } catch (error) {
    return res.status(500).json({ message: 'Unable to fetch station.', error: error.message });
  }
});

app.post('/stations', async (req, res) => {
  try {
    const stationData = validateStation(req.body);
    const stationRecord = { id: createId(), ...stationData };

    if (storeState.useMemoryStore) {
      inMemoryStore.stations.push(stationRecord);
      return res.status(201).json(stationRecord);
    }

    const station = await Station.create(stationRecord);
    return res.status(201).json(station.toObject());
  } catch (error) {
    const status = error.message.startsWith('Missing required station fields') ? 400 : 500;
    return res.status(status).json({ message: error.message });
  }
});

app.put('/stations/:id', async (req, res) => {
  try {
    const stationData = validateStation(req.body);

    if (storeState.useMemoryStore) {
      const index = inMemoryStore.stations.findIndex((station) => station.id === req.params.id || station._id?.toString() === req.params.id);
      if (index === -1) {
        return res.status(404).json({ message: 'Station not found.' });
      }

      inMemoryStore.stations[index] = { ...inMemoryStore.stations[index], ...stationData };
      return res.json(inMemoryStore.stations[index]);
    }

    const station = await Station.findByIdAndUpdate(req.params.id, stationData, { new: true, runValidators: true });
    if (!station) {
      return res.status(404).json({ message: 'Station not found.' });
    }

    return res.json(station.toObject());
  } catch (error) {
    const status = error.message.startsWith('Missing required station fields') ? 400 : 500;
    return res.status(status).json({ message: error.message });
  }
});

app.delete('/stations/:id', async (req, res) => {
  try {
    if (storeState.useMemoryStore) {
      const stationIndex = inMemoryStore.stations.findIndex((station) => station.id === req.params.id || station._id?.toString() === req.params.id);
      if (stationIndex === -1) {
        return res.status(404).json({ message: 'Station not found.' });
      }

      const [removed] = inMemoryStore.stations.splice(stationIndex, 1);
      return res.json({ message: 'Station deleted successfully.', station: removed });
    }

    const station = await Station.findByIdAndDelete(req.params.id);
    if (!station) {
      return res.status(404).json({ message: 'Station not found.' });
    }

    return res.json({ message: 'Station deleted successfully.', station: station.toObject() });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to delete station.', error: error.message });
  }
});

app.get('/bookings', async (req, res) => {
  try {
    const bookings = await getBookings(req.query);
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: 'Unable to fetch bookings.', error: error.message });
  }
});

app.get('/bookings/:id', async (req, res) => {
  try {
    const booking = await findBookingById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    return res.json(booking);
  } catch (error) {
    return res.status(500).json({ message: 'Unable to fetch booking.', error: error.message });
  }
});

app.post('/bookings', async (req, res) => {
  try {
    const bookingData = validateBooking(req.body);
    const station = await findStationById(bookingData.stationId);

    if (!station) {
      return res.status(404).json({ message: 'Selected station not found.' });
    }

    const bookingRecord = {
      ...bookingData,
      id: createId(),
      stationName: bookingData.stationName || station.name,
      status: bookingData.status || 'Confirmed'
    };

    const booking = await saveBooking(bookingRecord);
    return res.status(201).json(booking);
  } catch (error) {
    const status = error.message.startsWith('Missing required booking fields') || error.message.includes('durationHours') ? 400 : 500;
    return res.status(status).json({ message: error.message });
  }
});

app.put('/bookings/:id', async (req, res) => {
  try {
    const bookingData = validateBooking(req.body);
    const booking = await updateBookingById(req.params.id, bookingData);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    return res.json(booking);
  } catch (error) {
    const status = error.message.startsWith('Missing required booking fields') || error.message.includes('durationHours') ? 400 : 500;
    return res.status(status).json({ message: error.message });
  }
});

app.patch('/bookings/:id/cancel', async (req, res) => {
  try {
    const booking = await setBookingStatus(req.params.id, 'Cancelled');
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }
    if (booking.error) {
      return res.status(400).json({ message: booking.error });
    }
    return res.json({ message: 'Booking cancelled successfully.', booking });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to cancel booking.', error: error.message });
  }
});

app.delete('/bookings/:id', async (req, res) => {
  try {
    const booking = await deleteBookingById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    return res.json({ message: 'Booking deleted successfully.', booking });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to delete booking.', error: error.message });
  }
});

const startServer = () => {
  const server = app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  return server;
};

if (require.main === module) {
  connectDatabase().then((connected) => {
    if (connected) {
      startServer();
    } else {
      startServer();
    }
  });
}

module.exports = { app, connectDatabase, startServer, Station, Booking };
