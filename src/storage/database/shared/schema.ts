import { pgTable, serial, timestamp, varchar, integer, jsonb, index } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// 排行榜表 - 存储所有玩家的排名数据
export const rankings = pgTable(
  "rankings",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    user_id: varchar("user_id", { length: 64 }).notNull().unique(),  // 用户唯一标识（设备ID或UUID）
    name: varchar("name", { length: 128 }).notNull(),               // 用户名
    avatar: varchar("avatar", { length: 32 }).default('👨‍✈️'),       // 头像emoji
    routes: integer("routes").notNull().default(0),                 // 航线数
    level: integer("level").notNull().default(1),                   // 等级
    total_earnings: integer("total_earnings").notNull().default(0), // 总收入（以金币为单位）
    airports: integer("airports").notNull().default(0),             // 机场数
    city_routes: jsonb("city_routes").default({}),                  // 城市航线统计
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("rankings_routes_idx").on(table.routes),       // 排序字段
    index("rankings_user_id_idx").on(table.user_id),     // 查询字段
    index("rankings_updated_at_idx").on(table.updated_at), // 时间排序
  ]
);
