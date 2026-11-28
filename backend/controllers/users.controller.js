const usersModel = require('../models/users');
const {createToken} = require('../auth/jwt');
const bcrypt = require('bcrypt');

module.exports.loginUser = async (req,res,next) => {

    const {username,password} = req.body;
    // username = username.trim();
    // password = password.trim();

    if(!username || !password)
    {
        return res.status(400).json({
            message: "Username or password missing for login"
        })
    }
    console.log(username,password);

    try {
        let user = await usersModel.findOne({
            username
        })
    
        if(!user){
            return res.status(400).json({
                message: "Please enter correct username or email"
            })
        }
    
        let passwordMatched = bcrypt.compareSync(password,user.password);
        console.log(passwordMatched);
    
        if(!passwordMatched) {
            return res.status(400).json({
                message: "Incorrect password"
            })
        }
    
        //If user has entered correct username and password
        //provide jwt to the user
    
        let token = createToken({
            username: user.username,
            email: user.email
        })
    
        res.status(200).json({
            message: "Login success",
            token,
            user: {
                username: user.username,
                email: user.email,
            }
        })
    } catch (error) {
        res.status(500).json({
            message: error.message,
            error
        })
    }
}
module.exports.createUser = async (req,res,next) => {
     const {username,password,email,profileImage,address} = req.body;

     if(!username || !password)
     {
         return res.status(400).json({
            message: "Username or password is missing"
         })
     }

     try {
        let user = await usersModel.create({
           username,
           password,
           email: email || "",
           profileImage: profileImage || "",
           address: address || ""
        })
        res.status(200).json({
           message: "User created successfully",
           status: 200,
           user: {
               username,
               profileImage,
               email
           }
        })
     } catch (error) {
         res.status(500).json({
            message: error.message,
            error
         })
     }
}