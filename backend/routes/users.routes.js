const path = require('path');
const express = require('express');
const usersModel = require('../models/users');
const {createUser,loginUser} = require('../controllers/users.controller');
const { create } = require('domain');
const router = express.Router();

router.post('/create', createUser);
router.post('/signup',createUser);
router.post('/login',loginUser);

module.exports = router;