module.exports = {
  ...require("../package.json").build,
  directories: { output: "release-dev" },
  extraResources: [
    { from: "developer/builder.cjs", to: "developer/builder.cjs" },
  ],
};
