import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "mcp_connections" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"client_name" varchar NOT NULL,
  	"user_id" integer,
  	"redirect_host" varchar,
  	"last_used_at" timestamp(3) with time zone,
  	"client_id" varchar,
  	"redirect_uri" varchar,
  	"code_hash" varchar,
  	"code_challenge" varchar,
  	"code_expires_at" timestamp(3) with time zone,
  	"access_token_hash" varchar,
  	"access_token_expires_at" timestamp(3) with time zone,
  	"refresh_token_hash" varchar,
  	"refresh_token_expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "posts_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "people_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "issues_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "issues_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "issues_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "issues_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "events_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "topics_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "topics_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "topics_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "topics_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "team_members_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "team_members_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "team_members_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "team_members_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "pages_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "pages_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "pages_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "pages_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "media_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "newsletters_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "newsletters_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "newsletters_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "newsletters_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "forms_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "forms_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "forms_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "forms_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "form_submissions_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "form_submissions_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "form_submissions_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "form_submissions_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "redirects_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "redirects_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "redirects_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "redirects_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "homepage_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "homepage_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "header_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "header_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "footer_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "footer_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "site_settings_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "site_settings_update" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "mcp_connections_id" integer;
  ALTER TABLE "mcp_connections" ADD CONSTRAINT "mcp_connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "mcp_connections_user_idx" ON "mcp_connections" USING btree ("user_id");
  CREATE INDEX "mcp_connections_code_hash_idx" ON "mcp_connections" USING btree ("code_hash");
  CREATE INDEX "mcp_connections_access_token_hash_idx" ON "mcp_connections" USING btree ("access_token_hash");
  CREATE INDEX "mcp_connections_refresh_token_hash_idx" ON "mcp_connections" USING btree ("refresh_token_hash");
  CREATE INDEX "mcp_connections_refresh_token_expires_at_idx" ON "mcp_connections" USING btree ("refresh_token_expires_at");
  CREATE INDEX "mcp_connections_updated_at_idx" ON "mcp_connections" USING btree ("updated_at");
  CREATE INDEX "mcp_connections_created_at_idx" ON "mcp_connections" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_mcp_connections_fk" FOREIGN KEY ("mcp_connections_id") REFERENCES "public"."mcp_connections"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_mcp_connections_id_idx" ON "payload_locked_documents_rels" USING btree ("mcp_connections_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "mcp_connections" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "mcp_connections" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_mcp_connections_fk";
  
  DROP INDEX "payload_locked_documents_rels_mcp_connections_id_idx";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "posts_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "people_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "issues_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "issues_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "issues_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "issues_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "events_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "topics_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "topics_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "topics_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "topics_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "team_members_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "team_members_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "team_members_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "team_members_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "pages_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "pages_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "pages_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "pages_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "media_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "newsletters_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "newsletters_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "newsletters_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "newsletters_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "forms_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "forms_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "forms_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "forms_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "form_submissions_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "form_submissions_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "form_submissions_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "form_submissions_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "redirects_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "redirects_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "redirects_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "redirects_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "homepage_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "homepage_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "header_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "header_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "footer_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "footer_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "site_settings_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "site_settings_update";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "mcp_connections_id";`)
}
