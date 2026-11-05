// Loads .env exactly once (Node caches modules, so requiring this file many
// times only runs it the first time). quiet:true hides dotenv's startup log.
// Every file that reads process.env should require this first.
require('dotenv').config({ quiet: true });
