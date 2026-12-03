
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "access_grants": {
                  Row: {
                    "created_at": string,"expires_at": string | null,"granted_by": string | null,"group_id": string | null,"id": string,"invite_code": string | null,"kind": string,"revoked_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at"?: string | null,"granted_by"?: string | null,"group_id"?: string | null,"id"?: string,"invite_code"?: string | null,"kind"?: string,"revoked_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string | null,"granted_by"?: string | null,"group_id"?: string | null,"id"?: string,"invite_code"?: string | null,"kind"?: string,"revoked_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "access_grants_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"accounts": {
                  Row: {
                    "archived_at": string | null,"balance_cents": number,"balance_date": string,"created_at": string,"id": string,"in_forecast": boolean,"in_networth": boolean,"institution": string,"is_emergency_fund": boolean,"kind": string,"name": string,"sort": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"balance_cents"?: number,"balance_date"?: string,"created_at"?: string,"id"?: string,"in_forecast"?: boolean,"in_networth"?: boolean,"institution"?: string,"is_emergency_fund"?: boolean,"kind": string,"name": string,"sort"?: number,"user_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"balance_cents"?: number,"balance_date"?: string,"created_at"?: string,"id"?: string,"in_forecast"?: boolean,"in_networth"?: boolean,"institution"?: string,"is_emergency_fund"?: boolean,"kind"?: string,"name"?: string,"sort"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"activity_weeks": {
                  Row: {
                    "user_id": string,"week_start": string,"wildcard": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "user_id": string,"week_start": string,"wildcard"?: boolean
                  }
                  Update: {
                    "user_id"?: string,"week_start"?: string,"wildcard"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"admin_audit": {
                  Row: {
                    "action": string,"admin_id": string | null,"at": string,"detail": NonNullable<Json>,"id": string,"target_user": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"target_user"?: string | null
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"target_user"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"admin_notes": {
                  Row: {
                    "admin_id": string | null,"body": string,"created_at": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_id"?: string | null,"body": string,"created_at"?: string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "admin_id"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"app_config": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"asset_operations": {
                  Row: {
                    "amount_cents": number,"asset_id": string,"created_at": string,"date": string,"deleted_at": string | null,"id": string,"kind": string,"quantity": number | null,"recurring_month": string | null,"source": string,"unit_price_cents": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"asset_id": string,"created_at"?: string,"date": string,"deleted_at"?: string | null,"id"?: string,"kind": string,"quantity"?: number | null,"recurring_month"?: string | null,"source"?: string,"unit_price_cents"?: number | null,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"asset_id"?: string,"created_at"?: string,"date"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: string,"quantity"?: number | null,"recurring_month"?: string | null,"source"?: string,"unit_price_cents"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_operations_asset_id_fkey"
      columns: ["asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "archived_at": string | null,"balance_cents": number | null,"belonging": boolean,"by_units": boolean,"created_at": string,"id": string,"kind": string,"legacy_investment_id": string | null,"name": string,"plan_line_id": string | null,"platform": string | null,"price_at": string | null,"price_date": string | null,"recurring_from": string | null,"unit_price_cents": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"balance_cents"?: number | null,"belonging"?: boolean,"by_units"?: boolean,"created_at"?: string,"id"?: string,"kind"?: string,"legacy_investment_id"?: string | null,"name": string,"plan_line_id"?: string | null,"platform"?: string | null,"price_at"?: string | null,"price_date"?: string | null,"recurring_from"?: string | null,"unit_price_cents"?: number | null,"user_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"balance_cents"?: number | null,"belonging"?: boolean,"by_units"?: boolean,"created_at"?: string,"id"?: string,"kind"?: string,"legacy_investment_id"?: string | null,"name"?: string,"plan_line_id"?: string | null,"platform"?: string | null,"price_at"?: string | null,"price_date"?: string | null,"recurring_from"?: string | null,"unit_price_cents"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_legacy_investment_id_fkey"
      columns: ["legacy_investment_id"]
isOneToOne: true
      referencedRelation: "investments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_plan_line_id_fkey"
      columns: ["plan_line_id"]
isOneToOne: false
      referencedRelation: "plan_lines"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "color": string,"created_at": string,"id": string,"is_basic": boolean,"kind": string,"name": string,"original_name": string | null,"sort": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"id"?: string,"is_basic"?: boolean,"kind": string,"name": string,"original_name"?: string | null,"sort"?: number,"user_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"id"?: string,"is_basic"?: boolean,"kind"?: string,"name"?: string,"original_name"?: string | null,"sort"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"category_rules": {
                  Row: {
                    "category_id": string | null,"created_at": string,"id": string,"pattern": string,"plan_line_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"id"?: string,"pattern": string,"plan_line_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"id"?: string,"pattern"?: string,"plan_line_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "category_rules_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "category_rules_plan_line_id_fkey"
      columns: ["plan_line_id"]
isOneToOne: false
      referencedRelation: "plan_lines"
      referencedColumns: ["id"]
    }
                  ]
                },"challenge_marks": {
                  Row: {
                    "created_at": string,"day": string,"key": string,"member_id": string,"state": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"key": string,"member_id": string,"state": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"key"?: string,"member_id"?: string,"state"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenge_marks_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "challenge_members"
      referencedColumns: ["id"]
    }
                  ]
                },"challenge_members": {
                  Row: {
                    "challenge_id": string,"done_at": string | null,"id": string,"joined_at": string,"left_at": string | null,"show_on_board": boolean,"start_on": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "challenge_id": string,"done_at"?: string | null,"id"?: string,"joined_at"?: string,"left_at"?: string | null,"show_on_board"?: boolean,"start_on": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "challenge_id"?: string,"done_at"?: string | null,"id"?: string,"joined_at"?: string,"left_at"?: string | null,"show_on_board"?: boolean,"start_on"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenge_members_challenge_id_fkey"
      columns: ["challenge_id"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id"]
    }
                  ]
                },"challenges": {
                  Row: {
                    "action": string | null,"audience": string,"badge_name": string | null,"categories": (string)[],"created_at": string,"created_by": string | null,"days": number,"description": string,"done_automation_id": string | null,"group_id": string | null,"id": string,"image": string,"invite_code": string | null,"legacy_key": string | null,"measure": string,"points": number,"published_at": string | null,"reminder_automation_id": string | null,"show_board": boolean,"starts_on": string | null,"status": string,"target": number | null,"title": string,"updated_at": string,"wildcards": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action"?: string | null,"audience"?: string,"badge_name"?: string | null,"categories"?: (string)[],"created_at"?: string,"created_by"?: string | null,"days": number,"description"?: string,"done_automation_id"?: string | null,"group_id"?: string | null,"id"?: string,"image"?: string,"invite_code"?: string | null,"legacy_key"?: string | null,"measure": string,"points"?: number,"published_at"?: string | null,"reminder_automation_id"?: string | null,"show_board"?: boolean,"starts_on"?: string | null,"status"?: string,"target"?: never,"title": string,"updated_at"?: string,"wildcards"?: number
                  }
                  Update: {
                    "action"?: string | null,"audience"?: string,"badge_name"?: string | null,"categories"?: (string)[],"created_at"?: string,"created_by"?: string | null,"days"?: number,"description"?: string,"done_automation_id"?: string | null,"group_id"?: string | null,"id"?: string,"image"?: string,"invite_code"?: string | null,"legacy_key"?: string | null,"measure"?: string,"points"?: number,"published_at"?: string | null,"reminder_automation_id"?: string | null,"show_board"?: boolean,"starts_on"?: string | null,"status"?: string,"target"?: never,"title"?: string,"updated_at"?: string,"wildcards"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenges_done_automation_id_fkey"
      columns: ["done_automation_id"]
isOneToOne: false
      referencedRelation: "crm_automations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "challenges_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "challenges_reminder_automation_id_fkey"
      columns: ["reminder_automation_id"]
isOneToOne: false
      referencedRelation: "crm_automations"
      referencedColumns: ["id"]
    }
                  ]
                },"company_entries": {
                  Row: {
                    "amount_cents": number,"class": string,"created_at": string,"date": string,"id": string,"kind": string,"note": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"class"?: string,"created_at"?: string,"date": string,"id"?: string,"kind": string,"note"?: string,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"class"?: string,"created_at"?: string,"date"?: string,"id"?: string,"kind"?: string,"note"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"countries": {
                  Row: {
                    "benchmarks": NonNullable<Json>,"categories": NonNullable<Json>,"code": string,"currency": string,"default_locale": string,"enabled": boolean,"examples": NonNullable<Json>,"locale_number": string,"name": string,"pay_frequency": string,"sort": number,"tax_reserve_enabled": boolean,"tax_reserve_note": string,"terms": NonNullable<Json>,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "benchmarks"?: NonNullable<Json>,"categories"?: NonNullable<Json>,"code": string,"currency": string,"default_locale"?: string,"enabled"?: boolean,"examples"?: NonNullable<Json>,"locale_number"?: string,"name": string,"pay_frequency"?: string,"sort"?: number,"tax_reserve_enabled"?: boolean,"tax_reserve_note"?: string,"terms"?: NonNullable<Json>,"timezone": string
                  }
                  Update: {
                    "benchmarks"?: NonNullable<Json>,"categories"?: NonNullable<Json>,"code"?: string,"currency"?: string,"default_locale"?: string,"enabled"?: boolean,"examples"?: NonNullable<Json>,"locale_number"?: string,"name"?: string,"pay_frequency"?: string,"sort"?: number,"tax_reserve_enabled"?: boolean,"tax_reserve_note"?: string,"terms"?: NonNullable<Json>,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coupons": {
                  Row: {
                    "active": boolean,"applies_to": string,"code": string,"created_at": string,"duration_months": number | null,"expires_at": string | null,"id": string,"max_redemptions": number | null,"percent_off": number,"redemptions": number,"stripe_coupon_id": string | null,"stripe_promo_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"applies_to"?: string,"code": string,"created_at"?: string,"duration_months"?: number | null,"expires_at"?: string | null,"id"?: string,"max_redemptions"?: number | null,"percent_off": number,"redemptions"?: number,"stripe_coupon_id"?: string | null,"stripe_promo_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"applies_to"?: string,"code"?: string,"created_at"?: string,"duration_months"?: number | null,"expires_at"?: string | null,"id"?: string,"max_redemptions"?: number | null,"percent_off"?: number,"redemptions"?: number,"stripe_coupon_id"?: string | null,"stripe_promo_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"course_modules": {
                  Row: {
                    "course_id": string,"id": string,"sort": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"id"?: string,"sort"?: number,"title": string
                  }
                  Update: {
                    "course_id"?: string,"id"?: string,"sort"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_modules_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "cover_url": string,"description": string,"id": string,"number": number,"priority": string | null,"publish_at": string | null,"slug": string,"sort": number,"stage": string,"status": string,"tier": string,"title": string,"visible_group_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_url"?: string,"description"?: string,"id"?: string,"number": number,"priority"?: string | null,"publish_at"?: string | null,"slug": string,"sort"?: number,"stage": string,"status"?: string,"tier"?: string,"title": string,"visible_group_id"?: string | null
                  }
                  Update: {
                    "cover_url"?: string,"description"?: string,"id"?: string,"number"?: number,"priority"?: string | null,"publish_at"?: string | null,"slug"?: string,"sort"?: number,"stage"?: string,"status"?: string,"tier"?: string,"title"?: string,"visible_group_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_visible_group_id_fkey"
      columns: ["visible_group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_automations": {
                  Row: {
                    "created_at": string,"created_by": string | null,"exit_rules": NonNullable<Json>,"id": string,"name": string,"status": string,"steps": NonNullable<Json>,"transactional": boolean,"trigger": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"exit_rules"?: NonNullable<Json>,"id"?: string,"name"?: string,"status"?: string,"steps"?: NonNullable<Json>,"transactional"?: boolean,"trigger"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"exit_rules"?: NonNullable<Json>,"id"?: string,"name"?: string,"status"?: string,"steps"?: NonNullable<Json>,"transactional"?: boolean,"trigger"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"crm_campaigns": {
                  Row: {
                    "audience": NonNullable<Json>,"blocks": NonNullable<Json>,"bounced_count": number,"clicked_count": number,"created_at": string,"created_by": string | null,"enqueue_cursor": string | null,"enqueued_at": string | null,"id": string,"name": string,"opened_count": number,"preheader": string,"recipients_count": number,"scheduled_at": string | null,"scheduled_local": string | null,"send_mode": string,"sent_at": string | null,"sent_count": number,"status": string,"subject": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: NonNullable<Json>,"blocks"?: NonNullable<Json>,"bounced_count"?: number,"clicked_count"?: number,"created_at"?: string,"created_by"?: string | null,"enqueue_cursor"?: string | null,"enqueued_at"?: string | null,"id"?: string,"name"?: string,"opened_count"?: number,"preheader"?: string,"recipients_count"?: number,"scheduled_at"?: string | null,"scheduled_local"?: string | null,"send_mode"?: string,"sent_at"?: string | null,"sent_count"?: number,"status"?: string,"subject"?: string,"updated_at"?: string
                  }
                  Update: {
                    "audience"?: NonNullable<Json>,"blocks"?: NonNullable<Json>,"bounced_count"?: number,"clicked_count"?: number,"created_at"?: string,"created_by"?: string | null,"enqueue_cursor"?: string | null,"enqueued_at"?: string | null,"id"?: string,"name"?: string,"opened_count"?: number,"preheader"?: string,"recipients_count"?: number,"scheduled_at"?: string | null,"scheduled_local"?: string | null,"send_mode"?: string,"sent_at"?: string | null,"sent_count"?: number,"status"?: string,"subject"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"crm_connection_log": {
                  Row: {
                    "at": string,"bucket": string | null,"connection_id": string,"contact_id": string | null,"count": number,"id": number,"result": string,"via": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"bucket"?: string | null,"connection_id": string,"contact_id"?: string | null,"count"?: number,"id"?: never,"result": string,"via": string
                  }
                  Update: {
                    "at"?: string,"bucket"?: string | null,"connection_id"?: string,"contact_id"?: string | null,"count"?: number,"id"?: never,"result"?: string,"via"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crm_connection_log_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "crm_connections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crm_connection_log_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "crm_contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_connections": {
                  Row: {
                    "created_at": string,"created_by": string | null,"double_opt_in": boolean,"id": string,"name": string,"origins": (string)[],"secret": string,"slug": string,"status": string,"tag_ids": (string)[],"thanks_url": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"double_opt_in"?: boolean,"id"?: string,"name": string,"origins"?: (string)[],"secret"?: string,"slug": string,"status"?: string,"tag_ids"?: (string)[],"thanks_url"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"double_opt_in"?: boolean,"id"?: string,"name"?: string,"origins"?: (string)[],"secret"?: string,"slug"?: string,"status"?: string,"tag_ids"?: (string)[],"thanks_url"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"crm_consent_log": {
                  Row: {
                    "action": string,"applied": boolean,"at": string,"channel": string,"contact_id": string | null,"evidence": NonNullable<Json>,"id": number,"source": string,"value_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"applied"?: boolean,"at"?: string,"channel": string,"contact_id"?: string | null,"evidence"?: NonNullable<Json>,"id"?: never,"source": string,"value_hash"?: string | null
                  }
                  Update: {
                    "action"?: string,"applied"?: boolean,"at"?: string,"channel"?: string,"contact_id"?: string | null,"evidence"?: NonNullable<Json>,"id"?: never,"source"?: string,"value_hash"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"crm_contact_tags": {
                  Row: {
                    "added_at": string,"added_by": string,"contact_id": string,"tag_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_by"?: string,"contact_id": string,"tag_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_by"?: string,"contact_id"?: string,"tag_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crm_contact_tags_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "crm_contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crm_contact_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "crm_tags"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_contacts": {
                  Row: {
                    "country": string | null,"created_at": string,"email": string,"email_consent": boolean,"email_consent_at": string | null,"email_consent_source": string | null,"email_unsubscribed_at": string | null,"fields": NonNullable<Json>,"id": string,"last_activity_at": string | null,"locale": string,"name": string,"phone": string | null,"sms_consent": boolean,"sms_consent_at": string | null,"sms_consent_source": string | null,"sms_unsubscribed_at": string | null,"source": string,"source_detail": string,"stage": string,"timezone": string | null,"token": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "country"?: string | null,"created_at"?: string,"email": string,"email_consent"?: boolean,"email_consent_at"?: string | null,"email_consent_source"?: string | null,"email_unsubscribed_at"?: string | null,"fields"?: NonNullable<Json>,"id"?: string,"last_activity_at"?: string | null,"locale"?: string,"name"?: string,"phone"?: string | null,"sms_consent"?: boolean,"sms_consent_at"?: string | null,"sms_consent_source"?: string | null,"sms_unsubscribed_at"?: string | null,"source"?: string,"source_detail"?: string,"stage"?: string,"timezone"?: string | null,"token"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "country"?: string | null,"created_at"?: string,"email"?: string,"email_consent"?: boolean,"email_consent_at"?: string | null,"email_consent_source"?: string | null,"email_unsubscribed_at"?: string | null,"fields"?: NonNullable<Json>,"id"?: string,"last_activity_at"?: string | null,"locale"?: string,"name"?: string,"phone"?: string | null,"sms_consent"?: boolean,"sms_consent_at"?: string | null,"sms_consent_source"?: string | null,"sms_unsubscribed_at"?: string | null,"source"?: string,"source_detail"?: string,"stage"?: string,"timezone"?: string | null,"token"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"crm_enrollments": {
                  Row: {
                    "automation_id": string,"contact_id": string,"current_step_id": string | null,"enrolled_at": string,"exit_reason": string | null,"finished_at": string | null,"id": string,"next_at": string | null,"status": string,"trigger_event_id": number | null,"trigger_ref": string
                  }
                  ComputedFields: never
                  Insert: {
                    "automation_id": string,"contact_id": string,"current_step_id"?: string | null,"enrolled_at"?: string,"exit_reason"?: string | null,"finished_at"?: string | null,"id"?: string,"next_at"?: string | null,"status"?: string,"trigger_event_id"?: number | null,"trigger_ref"?: string
                  }
                  Update: {
                    "automation_id"?: string,"contact_id"?: string,"current_step_id"?: string | null,"enrolled_at"?: string,"exit_reason"?: string | null,"finished_at"?: string | null,"id"?: string,"next_at"?: string | null,"status"?: string,"trigger_event_id"?: number | null,"trigger_ref"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crm_enrollments_automation_id_fkey"
      columns: ["automation_id"]
isOneToOne: false
      referencedRelation: "crm_automations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crm_enrollments_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "crm_contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_events": {
                  Row: {
                    "at": string,"contact_id": string,"id": number,"kind": string,"processed_at": string | null,"ref": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"contact_id": string,"id"?: never,"kind": string,"processed_at"?: string | null,"ref"?: string
                  }
                  Update: {
                    "at"?: string,"contact_id"?: string,"id"?: never,"kind"?: string,"processed_at"?: string | null,"ref"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crm_events_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "crm_contacts"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_inbound_sms": {
                  Row: {
                    "message_sid": string,"received_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "message_sid": string,"received_at"?: string
                  }
                  Update: {
                    "message_sid"?: string,"received_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"crm_messages": {
                  Row: {
                    "attempts": number,"automation_id": string | null,"bounced_at": string | null,"campaign_id": string | null,"channel": string,"clicked_at": string | null,"complained_at": string | null,"contact_id": string,"created_at": string,"delivered_at": string | null,"enrollment_id": string | null,"error": string | null,"id": string,"locked_at": string | null,"opened_at": string | null,"provider_id": string | null,"scheduled_for": string,"sent_at": string | null,"source_key": string,"status": string,"step_id": string | null,"transactional": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"automation_id"?: string | null,"bounced_at"?: string | null,"campaign_id"?: string | null,"channel": string,"clicked_at"?: string | null,"complained_at"?: string | null,"contact_id": string,"created_at"?: string,"delivered_at"?: string | null,"enrollment_id"?: string | null,"error"?: string | null,"id"?: string,"locked_at"?: string | null,"opened_at"?: string | null,"provider_id"?: string | null,"scheduled_for"?: string,"sent_at"?: string | null,"source_key": string,"status"?: string,"step_id"?: string | null,"transactional"?: boolean
                  }
                  Update: {
                    "attempts"?: number,"automation_id"?: string | null,"bounced_at"?: string | null,"campaign_id"?: string | null,"channel"?: string,"clicked_at"?: string | null,"complained_at"?: string | null,"contact_id"?: string,"created_at"?: string,"delivered_at"?: string | null,"enrollment_id"?: string | null,"error"?: string | null,"id"?: string,"locked_at"?: string | null,"opened_at"?: string | null,"provider_id"?: string | null,"scheduled_for"?: string,"sent_at"?: string | null,"source_key"?: string,"status"?: string,"step_id"?: string | null,"transactional"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "crm_messages_automation_id_fkey"
      columns: ["automation_id"]
isOneToOne: false
      referencedRelation: "crm_automations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crm_messages_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "crm_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crm_messages_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "crm_contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crm_messages_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "crm_enrollments"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_pending_confirmations": {
                  Row: {
                    "confirmed_at": string | null,"connection_id": string,"created_at": string,"email_hash": string,"expires_at": string,"id": string,"payload": NonNullable<Json>,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"connection_id": string,"created_at"?: string,"email_hash": string,"expires_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"token_hash": string
                  }
                  Update: {
                    "confirmed_at"?: string | null,"connection_id"?: string,"created_at"?: string,"email_hash"?: string,"expires_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crm_pending_confirmations_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "crm_connections"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_suppressions": {
                  Row: {
                    "channel": string,"created_at": string,"id": string,"lifted_at": string | null,"reason": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": string,"created_at"?: string,"id"?: string,"lifted_at"?: string | null,"reason": string,"value": string
                  }
                  Update: {
                    "channel"?: string,"created_at"?: string,"id"?: string,"lifted_at"?: string | null,"reason"?: string,"value"?: string
                  }
                  Relationships: [
                    
                  ]
                },"crm_tags": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"system_key": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"system_key"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"system_key"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"csv_formats": {
                  Row: {
                    "bank": string,"id": string,"mapping": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bank": string,"id"?: string,"mapping": NonNullable<Json>,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "bank"?: string,"id"?: string,"mapping"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"csv_imports": {
                  Row: {
                    "account_id": string | null,"balance_diff_cents": number | null,"bank": string,"created_at": string,"id": string,"rows_duplicate": number,"rows_imported": number,"rows_total": number,"rows_transfer": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"balance_diff_cents"?: number | null,"bank"?: string,"created_at"?: string,"id"?: string,"rows_duplicate"?: number,"rows_imported"?: number,"rows_total"?: number,"rows_transfer"?: number,"user_id": string
                  }
                  Update: {
                    "account_id"?: string | null,"balance_diff_cents"?: number | null,"bank"?: string,"created_at"?: string,"id"?: string,"rows_duplicate"?: number,"rows_imported"?: number,"rows_total"?: number,"rows_transfer"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "csv_imports_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"debt_payments": {
                  Row: {
                    "amount_cents": number,"created_at": string,"date": string,"debt_id": string,"id": string,"kind": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"date": string,"debt_id": string,"id"?: string,"kind"?: string,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"date"?: string,"debt_id"?: string,"id"?: string,"kind"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debt_payments_debt_id_fkey"
      columns: ["debt_id"]
isOneToOne: false
      referencedRelation: "debts"
      referencedColumns: ["id"]
    }
                  ]
                },"debts": {
                  Row: {
                    "balance_cents": number,"closed_at": string | null,"created_at": string,"id": string,"kind": string,"name": string,"next_due": string | null,"payment_cents": number,"payment_frequency": string,"rate_bps": number,"schedule": Json | null,"start_balance_cents": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "balance_cents"?: number,"closed_at"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"name": string,"next_due"?: string | null,"payment_cents"?: number,"payment_frequency"?: string,"rate_bps"?: number,"schedule"?: Json | null,"start_balance_cents"?: number,"user_id": string
                  }
                  Update: {
                    "balance_cents"?: number,"closed_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"name"?: string,"next_due"?: string | null,"payment_cents"?: number,"payment_frequency"?: string,"rate_bps"?: number,"schedule"?: Json | null,"start_balance_cents"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"email_log": {
                  Row: {
                    "id": string,"kind": string,"ref": string,"sent_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"kind": string,"ref": string,"sent_at"?: string,"user_id": string
                  }
                  Update: {
                    "id"?: string,"kind"?: string,"ref"?: string,"sent_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"entitlements": {
                  Row: {
                    "access_until": string | null,"billing_interval": string | null,"cancel_at_period_end": boolean,"payment_failed_at": string | null,"pro_until": string | null,"state": string,"stripe_customer_id": string | null,"stripe_status": string | null,"stripe_subscription_id": string | null,"trial_ends_at": string | null,"trial_used": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_until"?: string | null,"billing_interval"?: string | null,"cancel_at_period_end"?: boolean,"payment_failed_at"?: string | null,"pro_until"?: string | null,"state"?: string,"stripe_customer_id"?: string | null,"stripe_status"?: string | null,"stripe_subscription_id"?: string | null,"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "access_until"?: string | null,"billing_interval"?: string | null,"cancel_at_period_end"?: boolean,"payment_failed_at"?: string | null,"pro_until"?: string | null,"state"?: string,"stripe_customer_id"?: string | null,"stripe_status"?: string | null,"stripe_subscription_id"?: string | null,"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"faqs": {
                  Row: {
                    "answer": string,"id": string,"locale": string,"published": boolean,"question": string,"sort": number,"topic": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"id"?: string,"locale"?: string,"published"?: boolean,"question": string,"sort"?: number,"topic"?: string
                  }
                  Update: {
                    "answer"?: string,"id"?: string,"locale"?: string,"published"?: boolean,"question"?: string,"sort"?: number,"topic"?: string
                  }
                  Relationships: [
                    
                  ]
                },"forecast_scenarios": {
                  Row: {
                    "config": NonNullable<Json>,"created_at": string,"id": string,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"name": string,"user_id": string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"goal_entries": {
                  Row: {
                    "amount_cents": number,"created_at": string,"date": string,"goal_id": string,"id": string,"kind": string,"note": string,"transaction_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"date": string,"goal_id": string,"id"?: string,"kind"?: string,"note"?: string,"transaction_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"date"?: string,"goal_id"?: string,"id"?: string,"kind"?: string,"note"?: string,"transaction_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_entries_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goal_entries_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"goal_leftovers": {
                  Row: {
                    "amount_cents": number,"decided_at": string,"entry_id": string | null,"goal_id": string | null,"month": number,"user_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number,"decided_at"?: string,"entry_id"?: string | null,"goal_id"?: string | null,"month": number,"user_id": string,"year": number
                  }
                  Update: {
                    "amount_cents"?: number,"decided_at"?: string,"entry_id"?: string | null,"goal_id"?: string | null,"month"?: number,"user_id"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_leftovers_entry_id_fkey"
      columns: ["entry_id"]
isOneToOne: false
      referencedRelation: "goal_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goal_leftovers_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id"]
    }
                  ]
                },"goals": {
                  Row: {
                    "account_id": string | null,"account_linked_on": string | null,"account_mode": string | null,"archived_at": string | null,"completed_at": string | null,"created_at": string,"id": string,"is_emergency_fund": boolean,"kind": string,"name": string,"target_cents": number,"target_date": string | null,"user_id": string,"why": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"account_linked_on"?: string | null,"account_mode"?: string | null,"archived_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"id"?: string,"is_emergency_fund"?: boolean,"kind"?: string,"name": string,"target_cents"?: number,"target_date"?: string | null,"user_id": string,"why"?: string
                  }
                  Update: {
                    "account_id"?: string | null,"account_linked_on"?: string | null,"account_mode"?: string | null,"archived_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"id"?: string,"is_emergency_fund"?: boolean,"kind"?: string,"name"?: string,"target_cents"?: number,"target_date"?: string | null,"user_id"?: string,"why"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goals_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "group_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"user_id": string
                  }
                  Update: {
                    "group_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"note": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"note"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"note"?: string
                  }
                  Relationships: [
                    
                  ]
                },"habit_sends": {
                  Row: {
                    "created_at": string,"day": string,"id": string,"kind": string,"pushed": number,"ref": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"id"?: string,"kind": string,"pushed"?: number,"ref": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"id"?: string,"kind"?: string,"pushed"?: number,"ref"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"investment_entries": {
                  Row: {
                    "amount_cents": number,"created_at": string,"date": string,"id": string,"investment_id": string,"kind": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"date": string,"id"?: string,"investment_id": string,"kind": string,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"date"?: string,"id"?: string,"investment_id"?: string,"kind"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "investment_entries_investment_id_fkey"
      columns: ["investment_id"]
isOneToOne: false
      referencedRelation: "investments"
      referencedColumns: ["id"]
    }
                  ]
                },"investments": {
                  Row: {
                    "archived_at": string | null,"contributed_cents": number,"created_at": string,"id": string,"kind": string,"name": string,"platform": string,"user_id": string,"value_cents": number,"value_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"contributed_cents"?: number,"created_at"?: string,"id"?: string,"kind"?: string,"name"?: string,"platform": string,"user_id": string,"value_cents"?: number,"value_date"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"contributed_cents"?: number,"created_at"?: string,"id"?: string,"kind"?: string,"name"?: string,"platform"?: string,"user_id"?: string,"value_cents"?: number,"value_date"?: string
                  }
                  Relationships: [
                    
                  ]
                },"invite_codes": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"group_id": string | null,"kind": string,"max_uses": number | null,"months": number | null,"until": string | null,"uses": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"group_id"?: string | null,"kind"?: string,"max_uses"?: number | null,"months"?: number | null,"until"?: string | null,"uses"?: number
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"group_id"?: string | null,"kind"?: string,"max_uses"?: number | null,"months"?: number | null,"until"?: string | null,"uses"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invite_codes_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_comments": {
                  Row: {
                    "author_name": string,"body": string,"created_at": string,"hidden_at": string | null,"id": string,"lesson_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name"?: string,"body": string,"created_at"?: string,"hidden_at"?: string | null,"id"?: string,"lesson_id": string,"user_id": string
                  }
                  Update: {
                    "author_name"?: string,"body"?: string,"created_at"?: string,"hidden_at"?: string | null,"id"?: string,"lesson_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_comments_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_media": {
                  Row: {
                    "lesson_id": string,"video_url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "lesson_id": string,"video_url"?: string
                  }
                  Update: {
                    "lesson_id"?: string,"video_url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_media_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: true
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_progress": {
                  Row: {
                    "completed_at": string,"lesson_id": string,"rating": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string,"lesson_id": string,"rating"?: number | null,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string,"lesson_id"?: string,"rating"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_progress_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lessons": {
                  Row: {
                    "course_id": string,"cta_screen": string | null,"description": string,"duration_sec": number,"id": string,"module_id": string | null,"points": number,"required": boolean,"sort": number,"tier": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"cta_screen"?: string | null,"description"?: string,"duration_sec"?: number,"id"?: string,"module_id"?: string | null,"points"?: number,"required"?: boolean,"sort"?: number,"tier"?: string,"title": string
                  }
                  Update: {
                    "course_id"?: string,"cta_screen"?: string | null,"description"?: string,"duration_sec"?: number,"id"?: string,"module_id"?: string | null,"points"?: number,"required"?: boolean,"sort"?: number,"tier"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lessons_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lessons_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "course_modules"
      referencedColumns: ["id"]
    }
                  ]
                },"mfa_attempts": {
                  Row: {
                    "failed": number,"locked_until": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "failed"?: number,"locked_until"?: string | null,"user_id": string
                  }
                  Update: {
                    "failed"?: number,"locked_until"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"mfa_backup_codes": {
                  Row: {
                    "code_hash": string,"created_at": string,"id": string,"used_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"created_at"?: string,"id"?: string,"used_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "code_hash"?: string,"created_at"?: string,"id"?: string,"used_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"month_closures": {
                  Row: {
                    "closed_at": string,"month": number,"reopened_at": string | null,"snapshot": NonNullable<Json>,"user_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string,"month": number,"reopened_at"?: string | null,"snapshot"?: NonNullable<Json>,"user_id": string,"year": number
                  }
                  Update: {
                    "closed_at"?: string,"month"?: number,"reopened_at"?: string | null,"snapshot"?: NonNullable<Json>,"user_id"?: string,"year"?: number
                  }
                  Relationships: [
                    
                  ]
                },"month_totals": {
                  Row: {
                    "amount_cents": number,"category_id": string,"month": number,"user_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number,"category_id": string,"month": number,"user_id": string,"year": number
                  }
                  Update: {
                    "amount_cents"?: number,"category_id"?: string,"month"?: number,"user_id"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "month_totals_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"networth_months": {
                  Row: {
                    "have_cents": number,"month": number,"owe_cents": number,"total_cents": number,"updated_at": string,"user_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "have_cents": number,"month": number,"owe_cents": number,"total_cents": number,"updated_at"?: string,"user_id": string,"year": number
                  }
                  Update: {
                    "have_cents"?: number,"month"?: number,"owe_cents"?: number,"total_cents"?: number,"updated_at"?: string,"user_id"?: string,"year"?: number
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"dedupe": string | null,"href": string | null,"id": string,"kind": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"dedupe"?: string | null,"href"?: string | null,"id"?: string,"kind": string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"dedupe"?: string | null,"href"?: string | null,"id"?: string,"kind"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"plan_cells": {
                  Row: {
                    "amount_cents": number,"line_id": string,"manual": boolean,"month": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number,"line_id": string,"manual"?: boolean,"month": number,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"line_id"?: string,"manual"?: boolean,"month"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_cells_line_id_fkey"
      columns: ["line_id"]
isOneToOne: false
      referencedRelation: "plan_lines"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_closes": {
                  Row: {
                    "closed_at": string | null,"line_id": string,"month": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"line_id": string,"month": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "closed_at"?: string | null,"line_id"?: string,"month"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_closes_line_id_fkey"
      columns: ["line_id"]
isOneToOne: false
      referencedRelation: "plan_lines"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_lines": {
                  Row: {
                    "amount_cents": number,"archived_at": string | null,"category_id": string,"created_at": string,"debt_id": string | null,"first_pay_date": string | null,"fixed": boolean | null,"frequency": string,"goal_id": string | null,"id": string,"investment_id": string | null,"kind": string,"name": string,"passive": boolean,"sort": number,"user_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number,"archived_at"?: string | null,"category_id": string,"created_at"?: string,"debt_id"?: string | null,"first_pay_date"?: string | null,"fixed"?: boolean | null,"frequency"?: string,"goal_id"?: string | null,"id"?: string,"investment_id"?: string | null,"kind": string,"name": string,"passive"?: boolean,"sort"?: number,"user_id": string,"year": number
                  }
                  Update: {
                    "amount_cents"?: number,"archived_at"?: string | null,"category_id"?: string,"created_at"?: string,"debt_id"?: string | null,"first_pay_date"?: string | null,"fixed"?: boolean | null,"frequency"?: string,"goal_id"?: string | null,"id"?: string,"investment_id"?: string | null,"kind"?: string,"name"?: string,"passive"?: boolean,"sort"?: number,"user_id"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_lines_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_lines_debt_id_fkey"
      columns: ["debt_id"]
isOneToOne: false
      referencedRelation: "debts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_lines_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_lines_investment_id_fkey"
      columns: ["investment_id"]
isOneToOne: false
      referencedRelation: "investments"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_marks": {
                  Row: {
                    "line_id": string,"marked_at": string,"month": number,"paid_count": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "line_id": string,"marked_at"?: string,"month": number,"paid_count"?: number | null,"user_id": string
                  }
                  Update: {
                    "line_id"?: string,"marked_at"?: string,"month"?: number,"paid_count"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_marks_line_id_fkey"
      columns: ["line_id"]
isOneToOne: false
      referencedRelation: "plan_lines"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_years": {
                  Row: {
                    "copied_from": number | null,"created_at": string,"user_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "copied_from"?: number | null,"created_at"?: string,"user_id": string,"year": number
                  }
                  Update: {
                    "copied_from"?: number | null,"created_at"?: string,"user_id"?: string,"year"?: number
                  }
                  Relationships: [
                    
                  ]
                },"point_events": {
                  Row: {
                    "at": string,"id": string,"kind": string,"points": number,"ref": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"id"?: string,"kind": string,"points": number,"ref": string,"user_id": string
                  }
                  Update: {
                    "at"?: string,"id"?: string,"kind"?: string,"points"?: number,"ref"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"price_regions": {
                  Row: {
                    "currency": string,"monthly_cents": number | null,"region": string,"stripe_price_first": string | null,"stripe_price_monthly": string | null,"stripe_price_yearly": string | null,"student_discount_pct": number,"yearly_cents": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "currency": string,"monthly_cents"?: number | null,"region": string,"stripe_price_first"?: string | null,"stripe_price_monthly"?: string | null,"stripe_price_yearly"?: string | null,"student_discount_pct"?: number,"yearly_cents"?: number | null
                  }
                  Update: {
                    "currency"?: string,"monthly_cents"?: number | null,"region"?: string,"stripe_price_first"?: string | null,"stripe_price_monthly"?: string | null,"stripe_price_yearly"?: string | null,"student_discount_pct"?: number,"yearly_cents"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"privacy_requests": {
                  Row: {
                    "done_at": string | null,"due_at": string,"id": string,"kind": string,"requested_at": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "done_at"?: string | null,"due_at"?: string,"id"?: string,"kind": string,"requested_at"?: string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "done_at"?: string | null,"due_at"?: string,"id"?: string,"kind"?: string,"requested_at"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_events": {
                  Row: {
                    "at": string,"id": number,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"id"?: never,"name": string,"user_id": string
                  }
                  Update: {
                    "at"?: string,"id"?: never,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "admin_role": string | null,"country": string,"created_at": string,"currency": string,"email": string,"first_steps": NonNullable<Json>,"id": string,"last_active_at": string | null,"last_name": string,"locale": string,"mov_level": string,"name": string,"onboarding_step": string,"password_changed_at": string | null,"pay_frequency": string,"phone": string,"prefs": NonNullable<Json>,"role": string,"suspended_at": string | null,"terms": NonNullable<Json>,"timezone": string,"wizard": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_role"?: string | null,"country"?: string,"created_at"?: string,"currency"?: string,"email": string,"first_steps"?: NonNullable<Json>,"id": string,"last_active_at"?: string | null,"last_name"?: string,"locale"?: string,"mov_level"?: string,"name"?: string,"onboarding_step"?: string,"password_changed_at"?: string | null,"pay_frequency"?: string,"phone"?: string,"prefs"?: NonNullable<Json>,"role"?: string,"suspended_at"?: string | null,"terms"?: NonNullable<Json>,"timezone"?: string,"wizard"?: NonNullable<Json>
                  }
                  Update: {
                    "admin_role"?: string | null,"country"?: string,"created_at"?: string,"currency"?: string,"email"?: string,"first_steps"?: NonNullable<Json>,"id"?: string,"last_active_at"?: string | null,"last_name"?: string,"locale"?: string,"mov_level"?: string,"name"?: string,"onboarding_step"?: string,"password_changed_at"?: string | null,"pay_frequency"?: string,"phone"?: string,"prefs"?: NonNullable<Json>,"role"?: string,"suspended_at"?: string | null,"terms"?: NonNullable<Json>,"timezone"?: string,"wizard"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "created_at": string,"endpoint": string,"id": string,"keys": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"endpoint": string,"id"?: string,"keys": NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"endpoint"?: string,"id"?: string,"keys"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recurring": {
                  Row: {
                    "account_id": string | null,"active": boolean,"amount_cents": number,"anchor_day": number | null,"category_id": string | null,"created_at": string,"description": string,"frequency": string,"goal_id": string | null,"id": string,"next_date": string,"plan_line_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"active"?: boolean,"amount_cents": number,"anchor_day"?: number | null,"category_id"?: string | null,"created_at"?: string,"description": string,"frequency": string,"goal_id"?: string | null,"id"?: string,"next_date": string,"plan_line_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "account_id"?: string | null,"active"?: boolean,"amount_cents"?: number,"anchor_day"?: number | null,"category_id"?: string | null,"created_at"?: string,"description"?: string,"frequency"?: string,"goal_id"?: string | null,"id"?: string,"next_date"?: string,"plan_line_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_plan_line_id_fkey"
      columns: ["plan_line_id"]
isOneToOne: false
      referencedRelation: "plan_lines"
      referencedColumns: ["id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "created_at": string,"id": string,"status": string,"subject": string,"tech": NonNullable<Json>,"topic": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"status"?: string,"subject": string,"tech"?: NonNullable<Json>,"topic"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"status"?: string,"subject"?: string,"tech"?: NonNullable<Json>,"topic"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tax_entries": {
                  Row: {
                    "amount_cents": number,"created_at": string,"date": string,"id": string,"kind": string,"note": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"date": string,"id"?: string,"kind": string,"note"?: string,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"date"?: string,"id"?: string,"kind"?: string,"note"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tax_settings": {
                  Row: {
                    "account_id": string | null,"company_enabled": boolean,"enabled": boolean,"percent_bps": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"company_enabled"?: boolean,"enabled"?: boolean,"percent_bps"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "account_id"?: string | null,"company_enabled"?: boolean,"enabled"?: boolean,"percent_bps"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tax_settings_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_messages": {
                  Row: {
                    "author_id": string | null,"body": string,"created_at": string,"from_admin": boolean,"id": string,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"body": string,"created_at"?: string,"from_admin"?: boolean,"id"?: string,"ticket_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"body"?: string,"created_at"?: string,"from_admin"?: boolean,"id"?: string,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"transaction_history": {
                  Row: {
                    "action": string,"after": Json | null,"at": string,"before": Json | null,"id": string,"transaction_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"after"?: Json | null,"at"?: string,"before"?: Json | null,"id"?: string,"transaction_id": string,"user_id": string
                  }
                  Update: {
                    "action"?: string,"after"?: Json | null,"at"?: string,"before"?: Json | null,"id"?: string,"transaction_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"transactions": {
                  Row: {
                    "account_id": string | null,"amount_cents": number,"category_id": string | null,"created_at": string,"date": string,"deleted_at": string | null,"description": string,"edited_at": string | null,"goal_id": string | null,"goal_role": string | null,"id": string,"import_id": string | null,"is_split": boolean,"kind": string,"note": string,"parent_id": string | null,"plan_line_id": string | null,"raw_description": string,"recurring_id": string | null,"source": string,"status": string,"tags": (string)[],"transfer_pair_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"amount_cents": number,"category_id"?: string | null,"created_at"?: string,"date": string,"deleted_at"?: string | null,"description"?: string,"edited_at"?: string | null,"goal_id"?: string | null,"goal_role"?: string | null,"id"?: string,"import_id"?: string | null,"is_split"?: boolean,"kind"?: string,"note"?: string,"parent_id"?: string | null,"plan_line_id"?: string | null,"raw_description"?: string,"recurring_id"?: string | null,"source"?: string,"status"?: string,"tags"?: (string)[],"transfer_pair_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "account_id"?: string | null,"amount_cents"?: number,"category_id"?: string | null,"created_at"?: string,"date"?: string,"deleted_at"?: string | null,"description"?: string,"edited_at"?: string | null,"goal_id"?: string | null,"goal_role"?: string | null,"id"?: string,"import_id"?: string | null,"is_split"?: boolean,"kind"?: string,"note"?: string,"parent_id"?: string | null,"plan_line_id"?: string | null,"raw_description"?: string,"recurring_id"?: string | null,"source"?: string,"status"?: string,"tags"?: (string)[],"transfer_pair_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_goal_id_fkey"
      columns: ["goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "csv_imports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_plan_line_id_fkey"
      columns: ["plan_line_id"]
isOneToOne: false
      referencedRelation: "plan_lines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_recurring_id_fkey"
      columns: ["recurring_id"]
isOneToOne: false
      referencedRelation: "recurring"
      referencedColumns: ["id"]
    }
                  ]
                },"user_badges": {
                  Row: {
                    "badge": string,"earned_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "badge": string,"earned_at"?: string,"user_id": string
                  }
                  Update: {
                    "badge"?: string,"earned_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_challenges": {
                  Row: {
                    "active": boolean,"challenge": string,"joined_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"challenge": string,"joined_at"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"challenge"?: string,"joined_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"watched_merchants": {
                  Row: {
                    "created_at": string,"id": string,"limit_cents": number | null,"name": string,"pattern": string,"tag": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"limit_cents"?: number | null,"name": string,"pattern": string,"tag"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"limit_cents"?: number | null,"name"?: string,"pattern"?: string,"tag"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_academy_dropoff":
{ Args: { "p_since"?: string }; Returns: {
              "course_title": string,"lesson_id": string,"lesson_title": string,"stuck": number
            }[]
                           },
"admin_admins":
{ Args: Record<PropertyKey, never>; Returns: {
              "admin_role": string,"email": string,"id": string,"mfa": boolean,"name": string
            }[]
                           },
"admin_challenge_totals":
{ Args: Record<PropertyKey, never>; Returns: {
              "challenge_id": string,"done": number,"joined": number,"left_count": number
            }[]
                           },
"admin_emails":
{ Args: { "p_ids": (string)[] }; Returns: {
              "email": string,"id": string,"locale": string,"name": string
            }[]
                           },
"admin_grant_access":
{ Args: { "p_expires": string,"p_group"?: string,"p_kind": string,"p_user": string }; Returns: undefined
                           },
"admin_invite":
{ Args: { "p_email": string,"p_role": string }; Returns: string
                           },
"admin_log":
{ Args: { "p_action": string,"p_detail": Json,"p_target": string }; Returns: undefined
                           },
"admin_plan_summary":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_revoke_access":
{ Args: { "p_user": string }; Returns: undefined
                           },
"admin_set_admin_role":
{ Args: { "p_role": string,"p_user": string }; Returns: undefined
                           },
"admin_set_role":
{ Args: { "p_role": string,"p_user": string }; Returns: undefined
                           },
"admin_set_suspended":
{ Args: { "p_on": boolean,"p_user": string }; Returns: undefined
                           },
"admin_summary":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_user":
{ Args: { "p_user": string }; Returns: Json
                           },
"admin_users":
{ Args: { "p_filter"?: string,"p_limit"?: number,"p_offset"?: number,"p_search"?: string }; Returns: {
              "access_until": string,"country": string,"created_at": string,"email": string,"groups": (string)[],"id": string,"last_active_at": string,"name": string,"payment_failed_at": string,"pro_until": string,"role": string,"state": string,"suspended_at": string,"total": number
            }[]
                           },
"admin_users_v2":
{ Args: { "p_country"?: string,"p_email"?: string,"p_filter"?: string,"p_limit"?: number,"p_offset"?: number,"p_role"?: string,"p_search"?: string }; Returns: {
              "access_until": string,"country": string,"created_at": string,"email": string,"groups": (string)[],"id": string,"last_active_at": string,"name": string,"payment_failed_at": string,"pro_until": string,"role": string,"state": string,"suspended_at": string,"total": number
            }[]
                           },
"admin_users_v3":
{ Args: { "p_country"?: string,"p_email"?: string,"p_filter"?: string,"p_limit"?: number,"p_offset"?: number,"p_role"?: string,"p_search"?: string }; Returns: {
              "access_until": string,"billing_interval": string,"country": string,"created_at": string,"email": string,"groups": (string)[],"id": string,"last_active_at": string,"name": string,"payment_failed_at": string,"pro_until": string,"role": string,"state": string,"stripe_status": string,"suspended_at": string,"total": number,"trial_ends_at": string
            }[]
                           },
"award_badge":
{ Args: { "p_badge": string }; Returns: boolean
                           },
"award_points":
{ Args: { "p_kind": string,"p_ref": string }; Returns: number
                           },
"can_write":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"challenge_account_ok":
{ Args: { "p_user": string }; Returns: boolean
                           },
"challenge_board":
{ Args: { "p_challenge": string }; Returns: {
              "days": number,"me": boolean,"name": string
            }[]
                           },
"challenge_can_go":
{ Args: { "p_challenge": string,"p_user": string }; Returns: boolean
                           },
"challenge_can_go_me":
{ Args: { "p_challenge": string }; Returns: boolean
                           },
"challenge_categories":
{ Args: Record<PropertyKey, never>; Returns: {
              "categories": (string)[],"challenge_id": string
            }[]
                           },
"challenge_checkin":
{ Args: { "p_done": boolean,"p_member": string }; Returns: Json
                           },
"challenge_community":
{ Args: Record<PropertyKey, never>; Returns: {
              "challenge_id": string,"people": number
            }[]
                           },
"challenge_count":
{ Args: { "p_action": string,"p_ref"?: string }; Returns: Json
                           },
"challenge_for_me":
{ Args: { "p_challenge": string }; Returns: boolean
                           },
"challenge_idle_members":
{ Args: { "p_days": number }; Returns: {
              "challenge_id": string,"last_day": string,"member_id": string,"user_id": string
            }[]
                           },
"challenge_info":
{ Args: Record<PropertyKey, never>; Returns: {
              "challenge_id": string,"creator": string,"for_me": boolean,"group_name": string,"people": number
            }[]
                           },
"challenge_join":
{ Args: { "p_challenge": string }; Returns: string
                           },
"challenge_last_mark":
{ Args: { "p_member": string }; Returns: string
                           },
"challenge_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "action": string,"audience": string,"badge_name": string,"days": number,"description": string,"id": string,"image": string,"measure": string,"points": number,"published_at": string,"show_board": boolean,"starts_on": string,"status": string,"target": number,"title": string,"wildcards": number
            }[]
                           },
"challenge_local_today":
{ Args: { "p_tz": string }; Returns: string
                           },
"challenge_notice":
{ Args: { "p_user": string }; Returns: {
              "day_n": number,"days": number,"member_id": string,"title": string
            }[]
                           },
"challenge_progress":
{ Args: { "p_member": string }; Returns: number
                           },
"challenge_set_board":
{ Args: { "p_member": string,"p_on": boolean }; Returns: boolean
                           },
"challenge_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"challenge_today_of":
{ Args: { "p_user": string }; Returns: string
                           },
"challenge_try_finish":
{ Args: { "p_member": string }; Returns: boolean
                           },
"challenge_visible":
{ Args: { "p_challenge": string,"p_user": string }; Returns: boolean
                           },
"community_closed_count":
{ Args: { "p_month": number,"p_year": number }; Returns: number
                           },
"coupon_rule":
{ Args: { "p_code": string }; Returns: {
              "applies_to": string,"expires_at": string
            }[]
                           },
"course_live":
{ Args: { "p_course": string }; Returns: boolean
                           },
"course_visible":
{ Args: { "p_course": string }; Returns: boolean
                           },
"crm_apply_consent":
{ Args: { "p_channel": string,"p_contact": string,"p_evidence"?: Json,"p_lift"?: boolean,"p_on": boolean,"p_source": string }; Returns: string
                           },
"crm_audience":
{ Args: { "p_after"?: string,"p_audience": Json,"p_limit"?: number }; Returns: {
              "country": string,"id": string,"timezone": string
            }[]
                           },
"crm_audience_count":
{ Args: { "p_audience": Json }; Returns: number
                           },
"crm_automation_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": number,"automation_id": string
            }[]
                           },
"crm_claim_messages":
{ Args: { "p_channel": string,"p_limit": number }; Returns: {
              "attempts": number,
"automation_id": string | null,
"bounced_at": string | null,
"campaign_id": string | null,
"channel": string,
"clicked_at": string | null,
"complained_at": string | null,
"contact_id": string,
"created_at": string,
"delivered_at": string | null,
"enrollment_id": string | null,
"error": string | null,
"id": string,
"locked_at": string | null,
"opened_at": string | null,
"provider_id": string | null,
"scheduled_for": string,
"sent_at": string | null,
"source_key": string,
"status": string,
"step_id": string | null,
"transactional": boolean
            }[]
                          SetofOptions: {
        from: "*"
        to: "crm_messages"
        isOneToOne: false
        isSetofReturn: true
      } },
"crm_connection_reject":
{ Args: { "p_connection": string,"p_result": string,"p_via": string }; Returns: undefined
                           },
"crm_connection_stats":
{ Args: Record<PropertyKey, never>; Returns: {
              "connection_id": string,"contacts": number,"last_at": string
            }[]
                           },
"crm_hash":
{ Args: { "p_value": string }; Returns: string
                           },
"crm_link_user":
{ Args: { "p_user": string }; Returns: string
                           },
"crm_log_consent":
{ Args: { "p_action": string,"p_applied": boolean,"p_channel": string,"p_contact": string,"p_evidence"?: Json,"p_source": string,"p_value": string }; Returns: undefined
                           },
"crm_message_event":
{ Args: { "p_at": string,"p_kind": string,"p_provider_id": string }; Returns: string
                           },
"crm_my_consent":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"crm_refresh_campaigns":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"crm_set_consent":
{ Args: { "p_channel": string,"p_contact": string,"p_evidence"?: Json,"p_on": boolean,"p_source": string }; Returns: string
                           },
"crm_set_my_consent":
{ Args: { "p_email": boolean,"p_phone"?: string,"p_sms": boolean }; Returns: Json
                           },
"crm_signup_confirmed":
{ Args: { "p_user": string }; Returns: undefined
                           },
"crm_sms_inbound":
{ Args: { "p_from": string,"p_kind": string,"p_sid": string }; Returns: string
                           },
"crm_summary":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"is_active_account":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin_of":
{ Args: { "p_section": string }; Returns: boolean
                           },
"is_admin_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_admin_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_points":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"my_tier":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"notify_me":
{ Args: { "p_body": string,"p_dedupe": string,"p_href": string,"p_kind": string,"p_title": string }; Returns: undefined
                           },
"redeem_invite":
{ Args: { "p_code": string }; Returns: string
                           },
"touch_week":
{ Args: { "p_week_start": string }; Returns: undefined
                           },
"use_wildcard":
{ Args: { "p_week_start": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
