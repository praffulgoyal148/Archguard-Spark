require('dotenv').config(); // To enable read from .env file
const passport = require('passport');
const LocalStrategy = require('passport-local');
const UserModel = require('../models/User.model');
const bcrypt = require('bcrypt');
var GoogleStrategy = require('passport-google-oauth20').Strategy;

// Note: Client Id and Client Secret we always put in .env file

//When I will push that code to githut tumhe .env file nhi milegi toh usko rokne ke liye we use .gitignore file. We will add .env file in .gitignore file so that it will not be pushed to github.

passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "http://localhost:4444/auth/google/callback"//It meand agar login success ho gya toh user ko kha pr bhejoge toh url bta do
},
    async function (accessToken, refreshToken, profile, cb) {
        let user = await UserModel.findOne({
            //To avoide duplicate entry in db we will check if user is already present in db or not. If user is already present in db then we will not create new user and if user is not present in db then we will create new user.
            googleid: profile.id
        })
        try {
            //Pehli baar user nhi milega to create krega
            if (user) return cb(null, user);
 
            user = await UserModel.create({
                username: profile.displayName,
                email: profile.emails?.[0]?.value,
                password: new Date().getTime,
                accessToken,
                profileImage: profile.photos[0].value || "",
                googleid: profile.id //It will not create another user if user has different googleId but same username. It will create another user if user has different googleId and different username.
            })
            return cb(null, user);
        } catch (error) {
            return cb(error);
        }

        // User.findOrCreate({ googleId: profile.id }, function (err, user) {
        //   return cb(err, user);
        // });
    }
));

passport.serializeUser(function (user, done) {
    done(null, user._id.toString());
});

passport.deserializeUser(async function (_id, done) {
    try {
        let user = await UserModel.findOne({
            _id
        });

        done(null, user);
    } catch (error) {
        done(error);
    }
});

passport.use(new LocalStrategy(
    async function (username, password, done) {
        try {
            let user = await UserModel.findOne({
                username
            })

            if (!user) { return done(null, false); }

            bcrypt.compare(password, user.password).then(function (result) {
                if (result == false) {
                    return done(null, false);
                }

                done(null, user);
            });
        } catch (error) {
            done(error);
        }
    }
));

module.exports = passport;
