import express from "express"
import "dotenv/config"
import path from "node:path"
import { fileURLToPath } from "node:url"
import userRouter from "./router/userRouter.js"
import workRouter from "./router/workRouter.js"
import session from "express-session"

const app = express()
const __dirname = path.dirname(fileURLToPath(import.meta.url))

app.set("views", path.join(__dirname, "views"))
app.set("view engine", "twig")
app.use(express.urlencoded({extended: true}))
app.use(express.static(path.join(__dirname, "public")))
app.use(session({
    name: "bigboss.sid",
    saveUninitialized: false,
    secret: process.env.SESSION_SECRET || "change-me-in-env",
    resave: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 4
    }
}))

app.use((req, res, next) => {
    res.locals.flash = req.session.flash
    delete req.session.flash
    next()
})

app.get("/", (req, res) => {
    if (req.session.companyId) {
        return res.redirect("/dashboard")
    }
    if (req.session.employeeId) {
        return res.redirect("/employee/dashboard")
    }
    return res.redirect("/login")
})

app.use(userRouter)
app.use(workRouter)

app.use((err, req, res, next) => {
    console.error(err)
    const status = err.status || 400
    res.status(status).render("pages/error.twig", {
        title: "Erreur",
        userLogged: req.userLogged,
        error: err.message || "Une erreur est survenue."
    })
})

const port = process.env.PORT || 3000

app.listen(port, (err)=>{
    if (err) {
       console.log(err);
        
    }else{
        console.log(`Connecté sur le port ${port}`);
    }
})
