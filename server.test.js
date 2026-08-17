const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./server');

async function withServer(callback) {
  const server = app.listen(0);
  const { port } = server.address();

  try {
    await callback(port);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('GET /api returns a helpful API message', async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/api`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.message, 'EV Charging Station Finder API is running.');
  });
});

test('GET /stations returns a station list', async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/stations`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(body));
  });
});

test('POST /stations accepts city and state information', async () => {
  await withServer(async (port) => {
    const payload = {
      name: 'Bengaluru Fast Charge',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      city: 'Bengaluru',
      address: 'MG Road, Bengaluru',
      chargingType: 'DC Fast Charge',
      availability: true,
      operatingHours: '24/7',
      contact: '+91-9876543210'
    };

    const response = await fetch(`http://127.0.0.1:${port}/stations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.state, 'Karnataka');
    assert.equal(body.district, 'Bengaluru Urban');
    assert.equal(body.city, 'Bengaluru');
  });
});

test('POST /bookings creates a booking with required fields', async () => {
  await withServer(async (port) => {
    const payload = {
      userName: 'Aarav Sharma',
      userEmail: 'aarav@example.com',
      phone: '9999999999',
      vehicleInfo: 'MG ZS EV',
      stationId: 'station-1',
      stationName: 'Central City Charging Hub',
      date: '2026-08-20',
      time: '10:30',
      durationHours: 1,
      status: 'Confirmed'
    };

    const response = await fetch(`http://127.0.0.1:${port}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.userName, 'Aarav Sharma');
    assert.equal(body.status, 'Confirmed');

    const listResponse = await fetch(`http://127.0.0.1:${port}/bookings`);
    const listBody = await listResponse.json();
    assert.ok(listBody.some((booking) => booking.userName === 'Aarav Sharma'));
  });
});

test('GET /stations can sort by nearby coordinates', async () => {
  await withServer(async (port) => {
    const response = await fetch(`http://127.0.0.1:${port}/stations?lat=12.9716&lon=77.5946`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.ok(Array.isArray(body));
    assert.ok(body.length > 0);
    assert.ok('latitude' in body[0] || 'longitude' in body[0]);
  });
});
