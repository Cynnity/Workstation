import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { pictureFiles } from "./pictures";
import { storage } from "./storage";

const files = pictureFiles("shopping-photo");
const picture = { id: "pic-1", image: "data:image/jpeg;base64,AAAA" };

it("saves each picture in its own file, and empties it when deleted", async () => {
  await files.save([picture]);
  expect(await files.load(["pic-1", "missing"])).toEqual([picture]);
  await files.remove(["pic-1"]);
  expect(await files.load(["pic-1"])).toEqual([]);
  // A sync never removes files, so the file stays, without the picture
  expect(await storage.readJson("shopping-photo-pic-1.json")).toMatchObject({ version: 1, image: null });
});
