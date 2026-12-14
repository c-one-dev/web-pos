/**
 * Rebuilds the products `sku_1` index as unique + sparse.
 *
 *   npx tsx scripts/fix-sku-index.ts            # report only, changes nothing
 *   npx tsx scripts/fix-sku-index.ts --apply    # drop and recreate the index
 *
 * Why: SKU is optional, and the model declares it `unique: true, sparse: true`.
 * But Mongoose never alters an index that already exists, so a database whose
 * `sku_1` index was built before `sparse` was added keeps a plain unique index.
 * That index treats every product without a SKU as `sku: null`, so the second
 * SKU-less product fails with "E11000 duplicate key ... dup key: { sku: null }".
 *
 * Reads DB_URI / DB_APP from the same .env files the app uses: with
 * NODE_ENV=production, .env.production wins over .env (as in `next start`);
 * otherwise .env.development does (as in `next dev`). On the live server run:
 *
 *   NODE_ENV=production npx --yes tsx scripts/fix-sku-index.ts [--apply]
 */
import { config } from "dotenv"
import mongoose from "mongoose"

config({ path: ".env", quiet: true })
config({
  path:
    process.env.NODE_ENV === "production"
      ? ".env.production"
      : ".env.development",
  override: true,
  quiet: true,
})

const apply = process.argv.includes("--apply")

async function main() {
  const uri = process.env.DB_URI
  if (!uri) throw new Error("DB_URI is not set")

  await mongoose.connect(uri, { dbName: process.env.DB_APP })
  const db = mongoose.connection.db!
  const products = db.collection("products")
  console.log(`Database: ${db.databaseName} on ${mongoose.connection.host}`)

  const index = (await products.indexes()).find((i) => i.name === "sku_1")
  console.log("Current sku_1 index:", index ?? "none")

  const nullSkus = await products.countDocuments({ sku: { $type: "null" } })
  const emptySkus = await products.countDocuments({ sku: "" })
  const missingSkus = await products.countDocuments({ sku: { $exists: false } })
  console.log(
    `Products with sku missing: ${missingSkus}, null: ${nullSkus}, "": ${emptySkus}`
  )

  if (index?.unique && index?.sparse) {
    console.log("Index is already unique + sparse. Nothing to do.")
    return
  }

  if (!apply) {
    console.log("Index needs rebuilding. Re-run with --apply to fix it.")
    return
  }

  // A sparse index still indexes an explicit null or "", so clear those first
  // or they would keep colliding with each other.
  if (nullSkus || emptySkus) {
    const res = await products.updateMany(
      { $or: [{ sku: { $type: "null" } }, { sku: "" }] },
      { $unset: { sku: "" } }
    )
    console.log(`Unset blank sku on ${res.modifiedCount} product(s).`)
  }

  if (index) {
    await products.dropIndex("sku_1")
    console.log("Dropped old sku_1 index.")
  }
  await products.createIndex(
    { sku: 1 },
    { name: "sku_1", unique: true, sparse: true }
  )
  console.log("Created sku_1 as unique + sparse.")
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
