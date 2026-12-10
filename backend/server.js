//step 1
require('dotenv').config();
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const app = require('./src/app');
const connectDB = require('./src/config/db');
// require('./src/config/redis');


const PORT = process.env.PORT || 5000;

connectDB();

app.listen(PORT , () => {
    console.log(`Server running on port ${PORT}`);
});

require('./worker/worker');