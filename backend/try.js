const { extractPages } = require("./src/services/pdf.service");
extractPages("C:/Users/santh/Dev/test.pdf").then((p) => console.log(p));