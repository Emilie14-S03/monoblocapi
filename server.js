import express from "express"
import "dotenv/config"
import userRouter from "./router/userRouter.js"
import workRouter from "./router/workRouter.js"
import session from "express-session"

const app = express()

app.use(express.urlencoded({extended: true}))
app.use(session({
    saveUninitialized: false,
    secret: process.env.SESSION_SECRET,
    resave: false
}))
app.use(userRouter)
app.use(workRouter)

app.listen(process.env.PORT, (err)=>{
    if (err) {
       console.log(err);
        
    }else{
        console.log(`Connecté sur le port ${process.env.PORT}`);
    }
})