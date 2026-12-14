/**
 * Deletes one product by its exact name, but only if no sale uses it.
 *
 *   npx tsx scripts/delete-product.ts "Test"            # report only
 *   npx tsx scripts/delete-product.ts "Test" --apply    # delete it
 *
 * The app has no delete for products on purpose: sales point at their
 * product, and removing one that was sold would break sale history and
 * reports. So this refuses when any sale references the product; deactivate
 * it in the app instead.
 *
 * Reads DB_URI / DB_APP like scripts/fix-sku-index.ts: with
 * NODE_ENV=production, .env.production wins over .env; otherwise
 * .env.development does.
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

const args = process.argv.slice(2)
const apply = args.includes("--apply")
const name = args.find((arg) => arg !== "--apply")

async function main() {
  if (!name) throw new Error('Usage: delete-product.ts "<exact name>" [--apply]')
  const uri = process.env.DB_URI
  if (!uri) throw new Error("DB_URI is not set")

  await mongoose.connect(uri, { dbName: process.env.DB_APP })
  const db = mongoose.connection.db!
  console.log(`Database: ${db.databaseName} on ${mongoose.connection.host}`)

  const matches = await db
    .collection("products")
    .find({ name })
    .project({ name: 1, sku: 1, currentPrice: 1, isActive: 1, createdAt: 1 })
    .toArray()

  if (matches.length !== 1) {
    console.log(`Found ${matches.length} product(s) named "${name}".`, matches)
    console.log("Need exactly one match. Nothing deleted.")
    return
  }

  const product = matches[0]
  console.log("Product:", product)

  const sales = await db
    .collection("sales")
    .countDocuments({ "items.product": product._id })
  console.log(`Sales using it: ${sales}`)

  if (sales > 0) {
    console.log("Used in sales, so it can't be deleted. Deactivate it instead.")
    return
  }

  if (!apply) {
    console.log("Safe to delete. Re-run with --apply to delete it.")
    return
  }

  await db.collection("products").deleteOne({ _id: product._id })
  console.log(`Deleted "${name}".`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
