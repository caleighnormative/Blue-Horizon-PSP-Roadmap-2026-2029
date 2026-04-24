/**
 * Adds seed data to your db
 *
 * @link https://www.prisma.io/docs/guides/database/seed-database
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // const firstPostId = '5c03994c-fc16-47e0-bd02-d218a370a078';
  // await prisma.post.upsert({
  //   where: {
  //     id: firstPostId,
  //   },
  //   create: {
  //     id: firstPostId,
  //     title: 'iOS 18.2: What You Can Do With Visual Intelligence',
  //     text: "Visual Intelligence is an Apple Intelligence feature that's exclusive to the iPhone 16 and iPhone 16 Pro models because it relies on the Camera...",
  //     url: 'https://www.macrumors.com/guide/visual-intelligence/',
  //     html: '<html><body><h1>Hello World</h1></body></html>',
  //     cleanContent: 'Hello World',
  //     hasCleanContent: true,
  //   },
  //   update: {},
  // });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
