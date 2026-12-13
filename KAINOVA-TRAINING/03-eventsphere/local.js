require("./assets");
require("./api/index").listen(process.env.PORT || 3000, "127.0.0.1");
