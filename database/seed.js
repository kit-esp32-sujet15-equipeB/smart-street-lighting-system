require('dotenv').config({
  path: require('path').resolve(__dirname, '../backend/.env')
});

const mongoose = require('../backend/node_modules/mongoose');
const User = require('../backend/src/models/User');

const seedAdmin = async () => {
  try {
    console.log('Connecting to MongoDB...');

    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000
    });

    console.log('MongoDB connected!');

    const existing = await User.findOne({ role: 'ADMIN' });

    if (existing) {
      console.log('ADMIN existe déjà:', existing.email);
      existing.password = 'Admin123!';
      await existing.save();
      console.log('Mot de passe ADMIN réinitialisé à Admin123!');
    } else {
      await User.create({
        email: 'admin@smartstreet.local',
        password: 'Admin123!',
        name: 'Administrateur',
        role: 'ADMIN'
      });
      console.log('ADMIN créé : admin@smartstreet.local / Admin123!');
    }

    await User.create({
      email: 'admin@smartstreet.local',
      password: 'Admin123!',
      name: 'Administrateur',
      role: 'ADMIN'
    });

    console.log('ADMIN créé avec succès!');
    console.log('Email: admin@smartstreet.local');
    console.log('Password: Admin123!');

  } catch (err) {
    console.error('Seeding error:', err);

  } finally {
    await mongoose.disconnect();
    console.log('MongoDB disconnected.');
  }
};

seedAdmin();
