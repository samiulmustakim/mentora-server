const express = require("express");
const app = express();
const cors = require("cors");
require("dotenv").config();
const port = process.env.PORT || 5000;
require("dotenv").config();
const { MongoClient, ObjectId } = require("mongodb");
const { createRemoteJWKSet, jwtVerify } = require("jose-cjs");

app.use(cors());
app.use(express.json());

const uri = process.env.MONGODB_URI;

const client = new MongoClient(uri);

const verifyToken = async (req, res, next) => {
    const { authorization } = req.headers;
    const token = authorization?.split(" ")[1];
    if (!token) {
        return res.status(401).json({
            message: "Token missing",
        });
    }
    try {
        const JWKS = createRemoteJWKSet(
            new URL(`${JWKS_URL }/api/auth/jwks`),
        );
        const { payload } = await jwtVerify(token, JWKS);
        req.user = payload;
        next();
    } catch (error) {
        console.error("Token validation failed:", error);

        return res.status(401).json({
            message: "Invalid token, try again",
        });
    }
};

async function connectToMongoDB() {
    try {
        await client.connect();

        const db = client.db("mentorabdd");
        const coursesCollection = db.collection("courses");

        app.get("/courses", async (req, res) => {
            const result = await coursesCollection.find().toArray();
            res.json(result);
        });

        app.get("/courses/:courseId", verifyToken, async (req, res) => {
            const { courseId } = req.params;
            const query = { _id: new ObjectId(courseId) };
            const course = await coursesCollection.findOne(query);
            res.send(course);
        });

        console.log("You successfully connected to MongoDB!");
        return client;
    } catch (err) {
        console.error("MongoDB connection failed:", err);
        throw err;
    }
}

async function disconnectFromMongoDB() {
    //   await client.close();
    //   console.log('MongoDB disconnected!');
}

connectToMongoDB();

app.get("/", (req, res) => {
    res.send("Hello World!");
});

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
});
