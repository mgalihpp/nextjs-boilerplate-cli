import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AuthProvider, DbProvider } from "./options";

export interface DbVariant {
  db: DbProvider;
  prismaVersion: string;
  prismaClientVersion: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  files: string[];
}

export const dbVariants: Record<DbProvider, DbVariant> = {
  postgresql: {
    db: "postgresql",
    prismaVersion: "^7.6.0",
    prismaClientVersion: "^7.6.0",
    dependencies: {
      "@prisma/adapter-pg": "^7.6.0",
      pg: "^8.16.0",
      dotenv: "^17.0.0",
    },
    devDependencies: { prisma: "^7.6.0", "@prisma/client": "^7.6.0" },
    files: [
      "prisma/schema.prisma",
      ".env.example",
      "lib/db.ts",
      "prisma.config.ts",
    ],
  },
  mysql: {
    db: "mysql",
    prismaVersion: "^7.6.0",
    prismaClientVersion: "^7.6.0",
    dependencies: {
      "@prisma/adapter-mariadb": "^7.6.0",
      mariadb: "^3.4.0",
      dotenv: "^17.0.0",
    },
    devDependencies: { prisma: "^7.6.0", "@prisma/client": "^7.6.0" },
    files: [
      "prisma/schema.prisma",
      ".env.example",
      "lib/db.ts",
      "prisma.config.ts",
    ],
  },
  sqlite: {
    db: "sqlite",
    prismaVersion: "^7.6.0",
    prismaClientVersion: "^7.6.0",
    dependencies: {
      "@prisma/adapter-better-sqlite3": "^7.6.0",
      "better-sqlite3": "^12.0.0",
      dotenv: "^17.0.0",
    },
    devDependencies: { prisma: "^7.6.0", "@prisma/client": "^7.6.0" },
    files: [
      "prisma/schema.prisma",
      ".env.example",
      "lib/db.ts",
      "prisma.config.ts",
    ],
  },
  mongodb: {
    db: "mongodb",
    prismaVersion: "^6.19.0",
    prismaClientVersion: "^6.19.0",
    dependencies: {},
    devDependencies: { prisma: "^6.19.0", "@prisma/client": "^6.19.0" },
    files: ["prisma/schema.prisma", ".env.example", "lib/db.ts"],
  },
};

export const sharedDependencies: Record<string, string> = {
  next: "^16.0.0",
  react: "^19.0.0",
  "react-dom": "^19.0.0",
  "better-auth": "^1.6.0",
  "@better-auth/prisma-adapter": "^1.6.0",
  "@trpc/server": "^11.0.0",
  "@trpc/client": "^11.0.0",
  "@trpc/react-query": "^11.0.0",
  "@tanstack/react-query": "^5.0.0",
  zod: "^3.25.0",
  "react-hook-form": "^7.85.0",
  "@hookform/resolvers": "^5.7.1",
  "class-variance-authority": "^0.7.1",
  clsx: "^2.1.1",
  "tailwind-merge": "^3.0.0",
  "lucide-react": "^1.31.0",
  "radix-ui": "^1.6.7",
  "next-themes": "^0.4.0",
  "tw-animate-css": "^1.2.0",
};

export const sharedDevDependencies: Record<string, string> = {
  typescript: "^5.8.0",
  "@types/node": "^24.0.0",
  "@types/react": "^19.0.0",
  "@types/react-dom": "^19.0.0",
  tailwindcss: "^4.0.0",
  "@tailwindcss/postcss": "^4.0.0",
  "@biomejs/biome": "^2.0.0",
  husky: "^9.1.0",
  tsx: "^4.19.0",
};

export const authEnvEntries: Record<AuthProvider, string[]> = {
  email: [],
  google: ['GOOGLE_CLIENT_ID=""', 'GOOGLE_CLIENT_SECRET=""'],
  github: ['GITHUB_CLIENT_ID=""', 'GITHUB_CLIENT_SECRET=""'],
};

export function templatesRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), "../templates");
}
