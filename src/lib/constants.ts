export const PRIMARY_TECH_ID = "mongodb";

export type TechDefinition = {
  id: string;
  displayName: string;
  aliases: string[];
};

export const DEFAULT_TECHS: TechDefinition[] = [
  {
    id: "mongodb",
    displayName: "MongoDB",
    aliases: ["mongodb", "mongo db", "mongo"]
  },
  {
    id: "postgresql",
    displayName: "PostgreSQL",
    aliases: ["postgresql", "postgres", "postgre sql"]
  },
  {
    id: "mysql",
    displayName: "MySQL",
    aliases: ["mysql", "my sql"]
  },
  {
    id: "mariadb",
    displayName: "MariaDB",
    aliases: ["mariadb", "maria db"]
  },
  {
    id: "sqlite",
    displayName: "SQLite",
    aliases: ["sqlite", "sqlite3", "sql lite"]
  },
  {
    id: "redis",
    displayName: "Redis",
    aliases: ["redis"]
  },
  {
    id: "elasticsearch",
    displayName: "Elasticsearch",
    aliases: ["elasticsearch", "elastic search", "elastic"]
  },
  {
    id: "dynamodb",
    displayName: "DynamoDB",
    aliases: ["dynamodb", "dynamo db"]
  },
  {
    id: "cassandra",
    displayName: "Cassandra",
    aliases: ["cassandra"]
  },
  {
    id: "firestore",
    displayName: "Firestore",
    aliases: ["firestore", "cloud firestore"]
  },
  {
    id: "supabase",
    displayName: "Supabase",
    aliases: ["supabase"]
  }
];

export const DEFAULT_PRIMARY_TECH = PRIMARY_TECH_ID;

export const DEFAULT_COMPETITOR_IDS = DEFAULT_TECHS
  .map((tech) => tech.id)
  .filter((id) => id !== PRIMARY_TECH_ID);

export const DEFAULT_MAX_PAGES = 2000;
export const DEFAULT_MAX_RUN_MINUTES = 60;

export const ALERT_THRESHOLDS = {
  mongoDropPercentage: 20,
  structureShiftPercentage: 30
} as const;
