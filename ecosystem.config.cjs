module.exports = {
  apps: [
    {
      name: 'vibefit-smridhi-fashions',
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      max_memory_restart: '512M',
      watch: false,
      autorestart: true,
    },
  ],
};
