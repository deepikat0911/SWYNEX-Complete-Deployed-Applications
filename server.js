require('dotenv').config();
const app = require('./api');
const port = Number(process.env.PORT || 5000);
app.listen(port, () => console.log(`QueueLess is running at http://localhost:${port}`));
