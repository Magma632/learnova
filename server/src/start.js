import { app, connectToDatabase } from "./index.js";

const port = Number(process.env.PORT || 4000);
await connectToDatabase();
app.listen(port, () => console.info("Learnova API listening on port " + port));

