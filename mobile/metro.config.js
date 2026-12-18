// The app shares pure modules (delivery zones, contact parsing) with the site and the order server.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, "../assets/lib"), path.resolve(__dirname, "../assets/content")];
module.exports = config;
