import { db } from './index.ts';
import { products } from './schema.ts';
import { eq, sql } from 'drizzle-orm';

// Procedurally generate 520 realistic hardware and sanitary products for testing 500+ performance and autocomplete
export async function seedSampleProductsForUser(userId: string) {
  try {
    // Check if the database already has products globally
    const existingCount = await db.select({ count: sql<number>`count(*)` })
      .from(products);
    
    if (existingCount[0] && Number(existingCount[0].count) > 0) {
      console.log(`Database already has ${existingCount[0].count} products in shared catalog. Skipping automatic seed.`);
      return;
    }

    console.log(`Starting sample product seed of 520 items for shared business storage: initiated by ${userId}`);

    const categories = [
      { name: "PVC & CPVC Pipes", prefixes: ["Astral", "Supreme", "Finolex", "Ashirvad"], units: ["meter", "length"] },
      { name: "Pipe Fittings (PVC)", prefixes: ["Supreme CPVC", "Astral PVC", "Ashirvad"], units: ["pcs", "box"] },
      { name: "Sanitary Ware & Basins", prefixes: ["Cera", "Parryware", "Hindware", "Jaquar"], units: ["pcs"] },
      { name: "Bathroom Taps & Showers", prefixes: ["Jaquar Continental", "Cera Opal", "Hindware Chrome", "Kohler Prime"], units: ["pcs"] },
      { name: "Valves & Controls", prefixes: ["Zoloto Brass", "L&T Valve", "Leader", "Audco"], units: ["pcs"] },
      { name: "Fasteners & Brass Fittings", prefixes: ["Hardware Gold", "Brass Elite", "Anchor Star"], units: ["pcs", "box"] },
      { name: "Adhesives & Sealants", prefixes: ["M-Seal", "Fevicol", "Pidilite WD-40", "Dr. Fixit"], units: ["pcs", "can"] },
      { name: "Hand Tools & Accessories", prefixes: ["Taparia", "Bosch", "Stanley", "Anchor"], units: ["pcs"] },
    ];

    const types = [
      ["Pipe 20mm (SDR 11)", "Pipe 25mm (SDR 11)", "Pipe 32mm (SDR 11)", "Pipe 40mm (SDR 13.5)", "Pipe 50mm", "Pipe 75mm (4kg/cm2)", "Pipe 110mm (6kg/cm2)", "Bend 90 Degree", "Coupling Plain", "Tee Equal", "Union Threaded", "Reducer 25x20mm", "End Cap Plain"],
      ["Elbow 90°", "Tee Equal", "Coupler Plain", "Union Female Threaded", "Reducer Bushing", "Brass-Threaded Elbow", "Ball Valve PVC", "MTA Thread", "FTA Thread"],
      ["Wash Basin White", "Wall Hung Basin", "One Piece Water Closet S-Trap", "Orissa Pan 20\"", "EWC S-Trap Commode", "Pedestal Stand", "Urinal Bowl Plain"],
      ["Pillar Cock Standard", "Basin Mixer Swivel", "Wall Mixer 2-in-1", "Bib Cock Short Body", "Angle Valve Classic", "Concealed Stop Cock 15mm", "Health Faucet standard", "Overhead Shower 4\" Round", "Shower Arm 9\""],
      ["Brass Ball Valve 1/2\"", "Brass Ball Valve 3/4\"", "Brass Gate Valve 1\"", "Non Return Valve 1.5\"", "Float Valve with Ball", "Foot Valve Heavy Duty"],
      ["Hex Bolt & Nut M6", "Hex Bolt & Nut M8", "Anchor Fastener 10mm", "Brass Nipple 1/2\"", "Brass Elbow 1/2\"", "Brass Tee Threaded", "Screws Star 1.5 inch"],
      ["Solvent Cement CPVC 100ml", "Solvent Cement PVC 250ml", "Thread Seal Teflon Tape 12m", "Silicone Sealant Clear 300ml", "Epoxy Adhesive Paste", "Dr Fixit Waterproof 1L"],
      ["Pipe Wrench 12 inch", "Spanner Set Double Ended", "Hacksaw Frame Heavy Duty", "Measuring Tape 5m", "Screwdriver Flat Standard", "Hammer Claw 500g", "Teflon Thread Cutter"]
    ];

    const itemsToInsert = [];
    let counter = 0;

    // We will generate products to reach around 520
    for (let c = 0; c < categories.length; c++) {
      const cat = categories[c];
      const itemTypes = types[c];

      for (const prefix of cat.prefixes) {
        for (const typeName of itemTypes) {
          // Generate 2 variations of each to create a massive realistic list
          for (const size of ["Heavy", "Standard"]) {
            counter++;
            const sku = `HW-${cat.name.substring(0, 3).toUpperCase()}-${String(counter).padStart(4, '0')}`;
            const basePrice = 50 + (counter % 12) * 85 + (counter % 3) * 120;
            
            itemsToInsert.push({
              userId,
              name: `${prefix} ${typeName} (${size})`,
              description: `High durability professional ${cat.name.toLowerCase()} item. Grade A industrial raw materials. SKU Code: ${sku}`,
              sku,
              category: cat.name,
              unit: cat.units[counter % cat.units.length],
              rate: String(basePrice),
            });
          }
        }
      }
    }

    // Now insert in batches of 100 to prevent database query parameter limit crashes
    const batchSize = 100;
    for (let i = 0; i < itemsToInsert.length; i += batchSize) {
      const batch = itemsToInsert.slice(i, i + batchSize);
      await db.insert(products).values(batch);
    }

    console.log(`Seeding complete. Inserted ${itemsToInsert.length} products successfully for ${userId}.`);
  } catch (error) {
    console.error("Failed to seed sample products for user:", error);
  }
}
