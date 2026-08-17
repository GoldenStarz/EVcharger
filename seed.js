const mongoose = require('mongoose');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/evcharging';

// Station schema
const stationSchema = new mongoose.Schema({
  name: String,
  location: String,
  address: String,
  chargingType: String,
  availability: Boolean,
  operatingHours: String,
  contact: String
});

const Station = mongoose.model('Station', stationSchema);

const sampleStations = [
  {
    name: 'Central City Charging Hub',
    location: 'Downtown',
    address: '123 Main St, City Center',
    chargingType: 'DC Fast Charge',
    availability: true,
    operatingHours: '24/7',
    contact: '+1-555-0001'
  },
  {
    name: 'Airport EV Station',
    location: 'Airport Area',
    address: '456 Airport Ave, Terminal 2',
    chargingType: 'AC Level 2',
    availability: true,
    operatingHours: '24/7',
    contact: '+1-555-0002'
  },
  {
    name: 'Mall Parking Charger',
    location: 'Shopping District',
    address: '789 Shop Lane, Mall Parking Lot',
    chargingType: 'AC Level 2',
    availability: false,
    operatingHours: '10:00 AM - 10:00 PM',
    contact: '+1-555-0003'
  },
  {
    name: 'Highway Rest Stop',
    location: 'North Highway',
    address: 'Mile 45, Interstate 5',
    chargingType: 'DC Fast Charge',
    availability: true,
    operatingHours: '24/7',
    contact: '+1-555-0004'
  },
  {
    name: 'Corporate Office Charger',
    location: 'Business District',
    address: '321 Tech Park, Building A',
    chargingType: 'AC Level 2',
    availability: true,
    operatingHours: '6:00 AM - 8:00 PM',
    contact: '+1-555-0005'
  },
  {
    name: 'University Campus Station',
    location: 'University Campus',
    address: '654 University Blvd, Parking Lot C',
    chargingType: 'AC Level 2',
    availability: true,
    operatingHours: '24/7',
    contact: '+1-555-0006'
  }
];

async function seedDatabase() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing stations
    await Station.deleteMany({});
    console.log('🗑️ Cleared existing stations');

    // Insert sample stations
    const inserted = await Station.insertMany(sampleStations);
    console.log(`✅ Inserted ${inserted.length} sample stations`);

    console.log('\n📋 Sample Stations:');
    inserted.forEach((station, index) => {
      console.log(`${index + 1}. ${station.name} - ${station.location}`);
    });

    await mongoose.disconnect();
    console.log('\n✅ Database seeded successfully!');
  } catch (error) {
    console.error('❌ Error seeding database:', error.message);
    process.exit(1);
  }
}

seedDatabase();
