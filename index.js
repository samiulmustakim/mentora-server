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
            new URL(`${process.env.JWKS_URL}/api/auth/jwks`),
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
        const enrollmentcollection = db.collection("enrollments");

        app.get("/courses", async (req, res) => {
            const { search } = req.query;
            let cursor;
            if (search) {
                 cursor =  coursesCollection.find({
                    $or: [
                        {
                            title: {
                                $regex: search,
                                $options: "i",
                            },
                        },
                        {
                            instructor: {
                                $regex: search,
                                $options: "i",
                            },
                        },
                    ],
                });
            }else {
                cursor = coursesCollection.find()
            }
            const result = await cursor.toArray();
            res.json(result);
        });

        app.get("/courses/:courseId", verifyToken, async (req, res) => {
            const { courseId } = req.params;
            const query = { _id: new ObjectId(courseId) };
            const course = await coursesCollection.findOne(query);
            res.send(course);
        });

        app.patch("/enrollments/:courseId", verifyToken, async (req, res) => {
            const { courseId } = req.params;
            const enrollmentData = req.body;

            const course = await coursesCollection.findOne({
                _id: new ObjectId(courseId),
            });

            if (!course) {
                return res.status(404).json({ message: "Course not found" });
            }
            await coursesCollection.updateOne(
                { _id: new ObjectId(courseId) },
                {
                    $inc: { enrollCount: 1 },
                    $set: {
                        lastEnrollment: new Date(),
                    },
                },
            );
            const result = await enrollmentcollection.insertOne({
                ...enrollmentData,
                enrolledAt: new Date(),
            });
            res.send(result);
        });

        app.get("/enrollments/:userId", verifyToken, async (req, res) => {
            const { userId } = req.params;
            const result = await enrollmentcollection
                .find({ userId: userId })
                .toArray();
            res.send(result);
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
