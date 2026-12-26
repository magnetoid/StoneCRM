CREATE TABLE "appointment" (
	"id" text PRIMARY KEY NOT NULL,
	"lead_id" text NOT NULL,
	"day" date NOT NULL,
	"time" text NOT NULL,
	"kind" text NOT NULL,
	"state" text DEFAULT 'coming' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointment_kind_check" CHECK ("appointment"."kind" in ('Yard visit', 'Home visit', 'Concept review')),
	CONSTRAINT "appointment_state_check" CHECK ("appointment"."state" in ('coming', 'done', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "client" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"family" text NOT NULL,
	"contact" text NOT NULL,
	"phone" text NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "container" (
	"id" text PRIMARY KEY NOT NULL,
	"number" integer NOT NULL,
	"factory_id" text NOT NULL,
	"status" text DEFAULT 'planning' NOT NULL,
	"since" date NOT NULL,
	"loads_on" date,
	"confirmed_on" date,
	"shipped_on" date,
	"customs_on" date,
	"arrived_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "container_number_unique" UNIQUE("number"),
	CONSTRAINT "container_status_check" CHECK ("container"."status" in ('planning', 'confirmed', 'shipped', 'customs', 'arrived'))
);
--> statement-breakpoint
CREATE TABLE "factory" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"name" text NOT NULL,
	"supplies" text NOT NULL,
	"place" text NOT NULL,
	"contact" text NOT NULL,
	"phone" text NOT NULL,
	"email" text NOT NULL,
	"lead_weeks" integer NOT NULL,
	"open_orders" integer DEFAULT 0 NOT NULL,
	"makes_monuments" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "factory_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "factory_change" (
	"id" text PRIMARY KEY NOT NULL,
	"seq" serial NOT NULL,
	"container_id" text NOT NULL,
	"day" date NOT NULL,
	"from_side" text NOT NULL,
	"what" text NOT NULL,
	"standing" text NOT NULL,
	"reply_text" text,
	"reply_day" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "factory_change_from_side_check" CHECK ("factory_change"."from_side" in ('us', 'factory')),
	CONSTRAINT "factory_change_standing_check" CHECK ("factory_change"."standing" in ('waiting', 'accepted', 'declined', 'update')),
	CONSTRAINT "factory_change_reply_check" CHECK (num_nonnulls("factory_change"."reply_text", "factory_change"."reply_day") in (0, 2))
);
--> statement-breakpoint
CREATE TABLE "history" (
	"id" serial PRIMARY KEY NOT NULL,
	"record_type" text NOT NULL,
	"record_id" text NOT NULL,
	"field" text NOT NULL,
	"old_value" text,
	"new_value" text,
	"by_user_id" text,
	"by_name" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"client_id" text NOT NULL,
	"cemetery" text NOT NULL,
	"section" text NOT NULL,
	"grave" text NOT NULL,
	"stage" text DEFAULT 'active' NOT NULL,
	"contract_date" date NOT NULL,
	"price_cents" integer NOT NULL,
	"deceased" text DEFAULT '' NOT NULL,
	"died" date,
	"stone" text DEFAULT '' NOT NULL,
	"pieces" text[] DEFAULT '{}' NOT NULL,
	"lettering" text DEFAULT '' NOT NULL,
	"drawings_status" text DEFAULT 'not_started' NOT NULL,
	"drawings_since" date NOT NULL,
	"lettering_status" text DEFAULT 'waiting' NOT NULL,
	"lettering_since" date NOT NULL,
	"photo_status" text DEFAULT 'not_needed' NOT NULL,
	"photo_since" date NOT NULL,
	"icon_status" text DEFAULT 'not_needed' NOT NULL,
	"icon_since" date NOT NULL,
	"measurement_status" text DEFAULT 'to_do' NOT NULL,
	"measurement_since" date NOT NULL,
	"footings" boolean DEFAULT false NOT NULL,
	"measurement_booked" date,
	"permit_status" text DEFAULT 'not_applied' NOT NULL,
	"permit_since" date NOT NULL,
	"order_status" text DEFAULT 'not_ordered' NOT NULL,
	"order_since" date NOT NULL,
	"order_code" text,
	"installation_status" text DEFAULT 'not_scheduled' NOT NULL,
	"installation_date" date,
	"making_status" text,
	"making_since" date,
	"making_factory_id" text,
	"making_asked" text[],
	"making_replies" integer,
	"making_starts" date,
	"making_ready_by" date,
	"making_attention" text,
	"number_of_jobs" integer,
	"description" text,
	"grave_checked" boolean DEFAULT false NOT NULL,
	"photo_size" text,
	"photo_shape" text,
	"icon_kind" text,
	"permit_paid" boolean DEFAULT false NOT NULL,
	"permit_price_cents" integer,
	"invoice_number" text,
	"fees_included" boolean,
	"payment_route" text,
	"xero_entry" text,
	"contractor" text,
	"contractor_cost_cents" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_number_unique" UNIQUE("number"),
	CONSTRAINT "job_stage_check" CHECK ("job"."stage" in ('active', 'installed', 'completed', 'cancelled')),
	CONSTRAINT "job_drawings_status_check" CHECK ("job"."drawings_status" in ('not_started', 'sent', 'approved', 'changes_requested')),
	CONSTRAINT "job_lettering_status_check" CHECK ("job"."lettering_status" in ('waiting', 'provided', 'layout_sent', 'approved', 'changes_requested')),
	CONSTRAINT "job_photo_status_check" CHECK ("job"."photo_status" in ('not_needed', 'to_order', 'ordered', 'received', 'sent_for_approval', 'approved')),
	CONSTRAINT "job_icon_status_check" CHECK ("job"."icon_status" in ('not_needed', 'to_order', 'ordered', 'received', 'sent_for_approval', 'approved')),
	CONSTRAINT "job_measurement_status_check" CHECK ("job"."measurement_status" in ('to_do', 'done')),
	CONSTRAINT "job_permit_status_check" CHECK ("job"."permit_status" in ('not_applied', 'applied', 'approved')),
	CONSTRAINT "job_order_status_check" CHECK ("job"."order_status" in ('not_ordered', 'ordered')),
	CONSTRAINT "job_installation_status_check" CHECK ("job"."installation_status" in ('not_scheduled', 'scheduled', 'installed')),
	CONSTRAINT "job_making_status_check" CHECK ("job"."making_status" in ('tender', 'accepted', 'working')),
	CONSTRAINT "job_icon_kind_check" CHECK ("job"."icon_kind" in ('ceramic', 'mosaic', 'etching')),
	CONSTRAINT "job_payment_route_check" CHECK ("job"."payment_route" in ('xero', 'cash', 'part_cash'))
);
--> statement-breakpoint
CREATE TABLE "lead" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"client_id" text NOT NULL,
	"source" text NOT NULL,
	"came_in" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"standing" text DEFAULT 'new' NOT NULL,
	"lost_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lead_number_unique" UNIQUE("number"),
	CONSTRAINT "lead_source_check" CHECK ("lead"."source" in ('Marketing visit', 'Referral', 'Website', 'Walk-in', 'Funeral director')),
	CONSTRAINT "lead_standing_check" CHECK ("lead"."standing" in ('new', 'called', 'appointment', 'proposal', 'won', 'lost'))
);
--> statement-breakpoint
CREATE TABLE "load_line" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"container_id" text,
	"factory_id" text NOT NULL,
	"product" text NOT NULL,
	"planned_crates" integer NOT NULL,
	"planned_weight_kg" integer NOT NULL,
	"planned_ready" date NOT NULL,
	"confirmed_crates" integer,
	"confirmed_weight_kg" integer,
	"confirmed_ready" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "load_line_job_id_unique" UNIQUE("job_id"),
	CONSTRAINT "load_line_confirmed_check" CHECK (num_nonnulls("load_line"."confirmed_crates", "load_line"."confirmed_weight_kg", "load_line"."confirmed_ready") in (0, 3))
);
--> statement-breakpoint
CREATE TABLE "note" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text,
	"lead_id" text,
	"text" text NOT NULL,
	"author_id" text,
	"author_role" text NOT NULL,
	"written_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "note_one_record_check" CHECK (num_nonnulls("note"."job_id", "note"."lead_id") = 1),
	CONSTRAINT "note_author_role_check" CHECK ("note"."author_role" in ('owner', 'office', 'drafter', 'site', 'production'))
);
--> statement-breakpoint
CREATE TABLE "payment" (
	"id" text PRIMARY KEY NOT NULL,
	"seq" serial NOT NULL,
	"job_id" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"method" text NOT NULL,
	"day" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"recorded_by" text,
	"voided_at" timestamp with time zone,
	"void_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proposal" (
	"id" text PRIMARY KEY NOT NULL,
	"lead_id" text NOT NULL,
	"what" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"sent" date NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"job_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "proposal_state_check" CHECK ("proposal"."state" in ('pending', 'accepted', 'declined'))
);
--> statement-breakpoint
CREATE TABLE "stock_hold" (
	"stock_item_id" text NOT NULL,
	"job_id" text NOT NULL,
	CONSTRAINT "stock_hold_stock_item_id_job_id_pk" PRIMARY KEY("stock_item_id","job_id")
);
--> statement-breakpoint
CREATE TABLE "stock_item" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"kind" text NOT NULL,
	"material" text NOT NULL,
	"width_mm" integer,
	"depth_mm" integer,
	"height_mm" integer,
	"on_hand" integer NOT NULL,
	"on_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_item_number_unique" UNIQUE("number"),
	CONSTRAINT "stock_item_size_check" CHECK (num_nonnulls("stock_item"."width_mm", "stock_item"."depth_mm", "stock_item"."height_mm") in (0, 3))
);
--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container" ADD CONSTRAINT "container_factory_id_factory_id_fk" FOREIGN KEY ("factory_id") REFERENCES "public"."factory"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factory_change" ADD CONSTRAINT "factory_change_container_id_container_id_fk" FOREIGN KEY ("container_id") REFERENCES "public"."container"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history" ADD CONSTRAINT "history_by_user_id_user_id_fk" FOREIGN KEY ("by_user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job" ADD CONSTRAINT "job_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job" ADD CONSTRAINT "job_making_factory_id_factory_id_fk" FOREIGN KEY ("making_factory_id") REFERENCES "public"."factory"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead" ADD CONSTRAINT "lead_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "load_line" ADD CONSTRAINT "load_line_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "load_line" ADD CONSTRAINT "load_line_container_id_container_id_fk" FOREIGN KEY ("container_id") REFERENCES "public"."container"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "load_line" ADD CONSTRAINT "load_line_factory_id_factory_id_fk" FOREIGN KEY ("factory_id") REFERENCES "public"."factory"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note" ADD CONSTRAINT "note_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note" ADD CONSTRAINT "note_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note" ADD CONSTRAINT "note_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_recorded_by_user_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_hold" ADD CONSTRAINT "stock_hold_stock_item_id_stock_item_id_fk" FOREIGN KEY ("stock_item_id") REFERENCES "public"."stock_item"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_hold" ADD CONSTRAINT "stock_hold_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE restrict ON UPDATE no action;