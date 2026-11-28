require('dotenv').config();
const path = require('path');
const express = require('express');
const app = express();
const mongoose = require('mongoose');
const PORT = 4444;

const usersRoutes = require('./routes/users.routes');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/users', usersRoutes);

app.get('/', (req, res) => {
    res.json({ message: 'Hello World' });
});

mongoose.connect('mongodb://localhost:27017/Archguard')
    .then(() => {
        app.listen(PORT, () => {
            console.log(`http://localhost:${PORT}`);
        })
    })
    .catch(err => {
        console.log(err);
    })