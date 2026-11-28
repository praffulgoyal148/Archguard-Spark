const jwt = require('jsonwebtoken');
const usersModel = require('../models/users');

module.exports.createToken = ({
    username,
    email
}) => {
    let token = jwt.sign({username,email}, process.env.JWT_SECRET);
    return token;
}