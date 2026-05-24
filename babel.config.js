const aliasPlugin = require('./apps/mobile/babel-plugin-module-resolver');

module.exports = function (api) {
  api.cache(true);

  return {
    presets: ['babel-preset-expo'],
    plugins: [aliasPlugin],
  };
};
