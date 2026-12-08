import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "./models/User.js";
import LostItem from "./models/LostItem.js";

async function seedDatabase() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is required.");
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to database.");

    const saltRounds = 10;

    const adminEmail = "admin@example.com";
    let adminUser = await User.findOne({ email: adminEmail });

    if (!adminUser) {
      adminUser = await User.create({
        email: adminEmail,
        passwordHash: await bcrypt.hash("Admin@123", saltRounds),
        role: "admin",
      });
      console.log("Created admin account:", adminEmail);
    } else if (adminUser.role !== "admin") {
      throw new Error("Admin email already belongs to a regular user");
    } else {
      console.log("Admin account already exists.");
    }

    const regularEmail = "user@example.com";
    let regularUser = await User.findOne({ email: regularEmail });

    if (!regularUser) {
      regularUser = await User.create({
        email: regularEmail,
        passwordHash: await bcrypt.hash("User@123", saltRounds),
        role: "user",
      });
      console.log("Created regular user account:", regularEmail);
    } else if (regularUser.role !== "user") {
      throw new Error("Regular user email has an unexpected role.");
    } else {
      console.log("Regular user account already exists.");
    }

    const sampleItems = [
      {
        owner: regularUser._id,
        title: "Black Leather Wallet",
        description: "Black leather wallet containing an ID card.",
        category: "Accessories",
        location: "W. E. B. Du Bois Library",
        dateLost: new Date(),
        color: "Black",
        contactInfo: regularEmail,
        status: "open",
      },
      {
        owner: regularUser._id,
        title: "Car Keys",
        description: "Keys with a brown bear keychain.",
        category: "Keys",
        location: "Campus Center",
        dateLost: new Date(),
        contactInfo: regularEmail,
        status: "open",
      },
      {
        owner: adminUser._id,
        title: "Blue Water Bottle",
        description: "Stainless steel insulated water bottle.",
        category: "Other",
        location: "Isenberg School of Management",
        dateLost: new Date(),
        color: "Blue",
        contactInfo: adminEmail,
        status: "closed",
      },
      {
        owner: regularUser._id,
        title: "Apple AirPods Pro",
        description: "White charging case with a gray cover.",
        category: "Electronics",
        location: "Worcester Dining Commons",
        dateLost: new Date(),
        color: "White",
        brand: "Apple",
        contactInfo: regularEmail,
        status: "open",
      },
    ];

    for (const item of sampleItems) {
      const exists = await LostItem.findOne({
        title: item.title,
        owner: item.owner,
      });

      if (!exists) {
        await LostItem.create(item);
        console.log("Created lost item:", item.title);
      } else {
        console.log("Lost item already exists:", item.title);
      }
    }

    console.log("Seeding completed successfully.");
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from database.");
  }
}

seedDatabase();
