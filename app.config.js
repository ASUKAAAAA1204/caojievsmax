const mobileConfig = require('./apps/mobile/app.json').expo;

module.exports = {
  expo: {
    ...mobileConfig,
    icon: './apps/mobile/assets/app-icon.png',
    splash: {
      ...mobileConfig.splash,
      image: './apps/mobile/assets/app-icon.png',
    },
    android: {
      ...mobileConfig.android,
      adaptiveIcon: {
        ...mobileConfig.android.adaptiveIcon,
        foregroundImage: './apps/mobile/assets/app-icon.png',
      },
    },
  },
};
