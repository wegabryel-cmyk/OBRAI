
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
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
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"after_data": Json | null,"before_data": Json | null,"created_at": string,"entity": string,"entity_id": string | null,"id": number,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: never,"workspace_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: never,"workspace_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"budget_revisions": {
                  Row: {
                    "approved_by": string,"budget_cents": number,"contingency_cents": number,"created_at": string,"id": string,"project_id": string,"reason": string,"stages": NonNullable<Json>,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_by": string,"budget_cents": number,"contingency_cents": number,"created_at"?: string,"id"?: string,"project_id": string,"reason": string,"stages": NonNullable<Json>,"version": number,"workspace_id": string
                  }
                  Update: {
                    "approved_by"?: string,"budget_cents"?: number,"contingency_cents"?: number,"created_at"?: string,"id"?: string,"project_id"?: string,"reason"?: string,"stages"?: NonNullable<Json>,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_revisions_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "budget_revisions_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    }
                  ]
                },"entry_payments": {
                  Row: {
                    "account_id": string | null,"amount_cents": number,"created_at": string,"created_by": string,"entry_id": string,"id": string,"method": Database["public"]['Enums']["payment_method"] | null,"notes": string | null,"paid_on": string,"receipt_path": string | null,"reversal_reason": string | null,"reversed_at": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"amount_cents": number,"created_at"?: string,"created_by": string,"entry_id": string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"] | null,"notes"?: string | null,"paid_on"?: string,"receipt_path"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "account_id"?: string | null,"amount_cents"?: number,"created_at"?: string,"created_by"?: string,"entry_id"?: string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"] | null,"notes"?: string | null,"paid_on"?: string,"receipt_path"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "entry_payments_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "finance_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "entry_payments_entry_id_workspace_id_fkey"
      columns: ["entry_id","workspace_id"]
isOneToOne: false
      referencedRelation: "financial_entries"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "entry_payments_entry_id_workspace_id_fkey"
      columns: ["entry_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_entries"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"finance_accounts": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["account_kind"],"name": string,"opening_balance_cents": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["account_kind"],"name": string,"opening_balance_cents"?: number,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["account_kind"],"name"?: string,"opening_balance_cents"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_accounts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_categories": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"is_system": boolean,"name": string,"slug": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"is_system"?: boolean,"name": string,"slug": string,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"is_system"?: boolean,"name"?: string,"slug"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_categories_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"financial_entries": {
                  Row: {
                    "account_id": string | null,"amount_cents": number,"cancel_reason": string | null,"cancelled_at": string | null,"category_id": string | null,"competence_date": string,"created_at": string,"created_by": string,"description": string,"due_date": string | null,"from_account_id": string | null,"id": string,"idempotency_key": string | null,"installment_group_id": string | null,"installment_number": number | null,"installment_total": number | null,"kind": Database["public"]['Enums']["entry_kind"],"notes": string | null,"payment_method": Database["public"]['Enums']["payment_method"] | null,"project_id": string | null,"purchase_order_id": string | null,"receipt_path": string | null,"reversal_reason": string | null,"reversed_at": string | null,"source": Database["public"]['Enums']["entry_source"],"stage_id": string | null,"supplier_id": string | null,"updated_at": string,"worker_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"amount_cents": number,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"category_id"?: string | null,"competence_date"?: string,"created_at"?: string,"created_by": string,"description": string,"due_date"?: string | null,"from_account_id"?: string | null,"id"?: string,"idempotency_key"?: string | null,"installment_group_id"?: string | null,"installment_number"?: number | null,"installment_total"?: number | null,"kind": Database["public"]['Enums']["entry_kind"],"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"project_id"?: string | null,"purchase_order_id"?: string | null,"receipt_path"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"source"?: Database["public"]['Enums']["entry_source"],"stage_id"?: string | null,"supplier_id"?: string | null,"updated_at"?: string,"worker_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "account_id"?: string | null,"amount_cents"?: number,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"category_id"?: string | null,"competence_date"?: string,"created_at"?: string,"created_by"?: string,"description"?: string,"due_date"?: string | null,"from_account_id"?: string | null,"id"?: string,"idempotency_key"?: string | null,"installment_group_id"?: string | null,"installment_number"?: number | null,"installment_total"?: number | null,"kind"?: Database["public"]['Enums']["entry_kind"],"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"] | null,"project_id"?: string | null,"purchase_order_id"?: string | null,"receipt_path"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"source"?: Database["public"]['Enums']["entry_source"],"stage_id"?: string | null,"supplier_id"?: string | null,"updated_at"?: string,"worker_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_entries_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "finance_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_category_id_workspace_id_fkey"
      columns: ["category_id","workspace_id"]
isOneToOne: false
      referencedRelation: "finance_categories"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_from_account_id_workspace_id_fkey"
      columns: ["from_account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "finance_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "financial_entries_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "v_stage_finance"
      referencedColumns: ["stage_id","project_id"]
    },{
      foreignKeyName: "financial_entries_supplier_id_workspace_id_fkey"
      columns: ["supplier_id","workspace_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_worker_id_workspace_id_fkey"
      columns: ["worker_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"member_project_access": {
                  Row: {
                    "project_id": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "project_id": string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "project_id"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_project_access_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "member_project_access_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "member_project_access_workspace_id_user_id_fkey"
      columns: ["workspace_id","user_id"]
isOneToOne: false
      referencedRelation: "workspace_members"
      referencedColumns: ["workspace_id","user_id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "billing_interval": string,"code": string,"created_at": string,"duration_months": number | null,"features": (string)[],"is_active": boolean,"is_public": boolean,"limits": NonNullable<Json>,"name": string,"price_cents": number,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_interval": string,"code": string,"created_at"?: string,"duration_months"?: number | null,"features"?: (string)[],"is_active"?: boolean,"is_public"?: boolean,"limits": NonNullable<Json>,"name": string,"price_cents": number,"sort_order"?: number
                  }
                  Update: {
                    "billing_interval"?: string,"code"?: string,"created_at"?: string,"duration_months"?: number | null,"features"?: (string)[],"is_active"?: boolean,"is_public"?: boolean,"limits"?: NonNullable<Json>,"name"?: string,"price_cents"?: number,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"city": string | null,"created_at": string,"default_workspace_id": string | null,"full_name": string | null,"id": string,"is_platform_admin": boolean,"onboarding_completed_at": string | null,"phone": string | null,"state": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"city"?: string | null,"created_at"?: string,"default_workspace_id"?: string | null,"full_name"?: string | null,"id": string,"is_platform_admin"?: boolean,"onboarding_completed_at"?: string | null,"phone"?: string | null,"state"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"city"?: string | null,"created_at"?: string,"default_workspace_id"?: string | null,"full_name"?: string | null,"id"?: string,"is_platform_admin"?: boolean,"onboarding_completed_at"?: string | null,"phone"?: string | null,"state"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_default_workspace_fk"
      columns: ["default_workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"project_stages": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"physical_progress": number,"planned_cents": number,"planned_end": string | null,"planned_start": string | null,"position": number,"project_id": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"physical_progress"?: number,"planned_cents"?: number,"planned_end"?: string | null,"planned_start"?: string | null,"position"?: number,"project_id": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"physical_progress"?: number,"planned_cents"?: number,"planned_end"?: string | null,"planned_start"?: string | null,"position"?: number,"project_id"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_stages_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "project_stages_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "address_line": string | null,"archived_at": string | null,"area_m2": number | null,"budget_alert_thresholds": (number)[],"budget_cents": number,"city": string | null,"contingency_cents": number,"cover_path": string | null,"created_at": string,"created_by": string | null,"description": string | null,"expected_end_date": string | null,"id": string,"name": string,"notes": string | null,"physical_progress_override": number | null,"situation": Database["public"]['Enums']["project_situation"] | null,"start_date": string | null,"state": string | null,"status": Database["public"]['Enums']["project_status"],"type": Database["public"]['Enums']["project_type"],"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line"?: string | null,"archived_at"?: string | null,"area_m2"?: number | null,"budget_alert_thresholds"?: (number)[],"budget_cents"?: number,"city"?: string | null,"contingency_cents"?: number,"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"expected_end_date"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"physical_progress_override"?: number | null,"situation"?: Database["public"]['Enums']["project_situation"] | null,"start_date"?: string | null,"state"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"type"?: Database["public"]['Enums']["project_type"],"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "address_line"?: string | null,"archived_at"?: string | null,"area_m2"?: number | null,"budget_alert_thresholds"?: (number)[],"budget_cents"?: number,"city"?: string | null,"contingency_cents"?: number,"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"expected_end_date"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"physical_progress_override"?: number | null,"situation"?: Database["public"]['Enums']["project_situation"] | null,"start_date"?: string | null,"state"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"type"?: Database["public"]['Enums']["project_type"],"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"created_at": string,"current_period_end": string | null,"id": string,"plan_code": string,"provider": string | null,"provider_customer_id": string | null,"provider_subscription_id": string | null,"status": Database["public"]['Enums']["subscription_status"],"trial_ends_at": string | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"plan_code": string,"provider"?: string | null,"provider_customer_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"plan_code"?: string,"provider"?: string | null,"provider_customer_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "subscriptions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: true
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"document": string | null,"email": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"document"?: string | null,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"document"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suppliers_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"user_consents": {
                  Row: {
                    "document_version": string,"granted_at": string,"id": string,"ip_hash": string | null,"purpose": string,"revoked_at": string | null,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "document_version": string,"granted_at"?: string,"id"?: string,"ip_hash"?: string | null,"purpose": string,"revoked_at"?: string | null,"user_agent"?: string | null,"user_id": string
                  }
                  Update: {
                    "document_version"?: string,"granted_at"?: string,"id"?: string,"ip_hash"?: string | null,"purpose"?: string,"revoked_at"?: string | null,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workers": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"daily_rate_cents": number | null,"id": string,"name": string,"phone": string | null,"trade": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"daily_rate_cents"?: number | null,"id"?: string,"name": string,"phone"?: string | null,"trade"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"daily_rate_cents"?: number | null,"id"?: string,"name"?: string,"phone"?: string | null,"trade"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workers_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_invites": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"token_hash": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["member_role"],"token_hash": string,"workspace_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"token_hash"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_invites_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_members": {
                  Row: {
                    "all_projects": boolean,"blocked_modules": (string)[],"created_at": string,"invited_by": string | null,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"status": Database["public"]['Enums']["member_status"],"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_projects"?: boolean,"blocked_modules"?: (string)[],"created_at"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role": Database["public"]['Enums']["member_role"],"status"?: Database["public"]['Enums']["member_status"],"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "all_projects"?: boolean,"blocked_modules"?: (string)[],"created_at"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"status"?: Database["public"]['Enums']["member_status"],"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_members_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"kind": Database["public"]['Enums']["workspace_kind"],"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"kind"?: Database["public"]['Enums']["workspace_kind"],"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["workspace_kind"],"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "v_entries": {
                  Row: {
                    "account_id": string | null,"amount_cents": number | null,"cancel_reason": string | null,"cancelled_at": string | null,"category_id": string | null,"competence_date": string | null,"created_at": string | null,"created_by": string | null,"description": string | null,"due_date": string | null,"from_account_id": string | null,"id": string | null,"idempotency_key": string | null,"installment_group_id": string | null,"installment_number": number | null,"installment_total": number | null,"kind": Database["public"]['Enums']["entry_kind"] | null,"last_paid_on": string | null,"notes": string | null,"open_cents": number | null,"paid_cents": number | null,"payment_method": Database["public"]['Enums']["payment_method"] | null,"project_id": string | null,"purchase_order_id": string | null,"receipt_path": string | null,"reversal_reason": string | null,"reversed_at": string | null,"source": Database["public"]['Enums']["entry_source"] | null,"stage_id": string | null,"status": string | null,"supplier_id": string | null,"updated_at": string | null,"worker_id": string | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "financial_entries_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "finance_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_category_id_workspace_id_fkey"
      columns: ["category_id","workspace_id"]
isOneToOne: false
      referencedRelation: "finance_categories"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_from_account_id_workspace_id_fkey"
      columns: ["from_account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "finance_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "financial_entries_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "v_stage_finance"
      referencedColumns: ["stage_id","project_id"]
    },{
      foreignKeyName: "financial_entries_supplier_id_workspace_id_fkey"
      columns: ["supplier_id","workspace_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_worker_id_workspace_id_fkey"
      columns: ["worker_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"v_project_finance": {
                  Row: {
                    "budget_cents": number | null,"committed_cents": number | null,"contingency_cents": number | null,"contributions_cents": number | null,"income_received_cents": number | null,"overdue_cents": number | null,"paid_cents": number | null,"payable_cents": number | null,"project_id": string | null,"refunds_received_cents": number | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "projects_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"v_stage_finance": {
                  Row: {
                    "committed_cents": number | null,"name": string | null,"paid_cents": number | null,"payable_cents": number | null,"physical_progress": number | null,"planned_cents": number | null,"position": number | null,"project_id": string | null,"stage_id": string | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "project_stages_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "project_stages_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_workspace_invite":
{ Args: { "p_token": string }; Returns: string
                           },
"complete_onboarding":
{ Args: { "p": Json }; Returns: Json
                           },
"create_workspace":
{ Args: { "p_kind"?: Database["public"]['Enums']["workspace_kind"],"p_name": string }; Returns: string
                           },
"find_possible_duplicates":
{ Args: { "p_amount_cents": number,"p_date": string,"p_project": string,"p_workspace": string }; Returns: {
              "amount_cents": number,"competence_date": string,"description": string,"id": string
            }[]
                           },
"record_entry":
{ Args: { "p": Json }; Returns: (string)[]
                           },
"revise_budget":
{ Args: { "p_budget_cents": number,"p_contingency_cents": number,"p_project": string,"p_reason": string,"p_stages": Json }; Returns: number
                           },
"revoke_workspace_member":
{ Args: { "p_user": string,"p_workspace": string }; Returns: undefined
                           },
"transfer_stage_budget":
{ Args: { "p_amount_cents": number,"p_from_stage": string,"p_project": string,"p_reason": string,"p_to_stage": string }; Returns: number
                           }
          }
          Enums: {
            "account_kind": "checking"|"savings"|"cash"|"credit_card"|"other","entry_kind": "expense"|"income"|"contribution"|"refund"|"transfer","entry_source": "app"|"whatsapp"|"web_assistant"|"import"|"automation","member_role": "owner"|"admin"|"partner"|"collaborator"|"foreman"|"engineer"|"viewer","member_status": "active"|"revoked","payment_method": "pix"|"cash"|"debit_card"|"credit_card"|"bank_slip"|"bank_transfer"|"check"|"other","project_situation": "planning"|"not_started"|"in_progress"|"finishing","project_status": "planning"|"in_progress"|"paused"|"finishing"|"completed"|"archived"|"cancelled","project_type": "residential_construction"|"residential_renovation"|"commercial_construction"|"commercial_renovation"|"build_to_sell"|"build_to_rent"|"other","subscription_status": "trialing"|"active"|"past_due"|"unpaid"|"cancelled"|"expired","workspace_kind": "person"|"family"|"partnership"|"investor"|"small_business"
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
            "account_kind": ["checking", "savings", "cash", "credit_card", "other"],"entry_kind": ["expense", "income", "contribution", "refund", "transfer"],"entry_source": ["app", "whatsapp", "web_assistant", "import", "automation"],"member_role": ["owner", "admin", "partner", "collaborator", "foreman", "engineer", "viewer"],"member_status": ["active", "revoked"],"payment_method": ["pix", "cash", "debit_card", "credit_card", "bank_slip", "bank_transfer", "check", "other"],"project_situation": ["planning", "not_started", "in_progress", "finishing"],"project_status": ["planning", "in_progress", "paused", "finishing", "completed", "archived", "cancelled"],"project_type": ["residential_construction", "residential_renovation", "commercial_construction", "commercial_renovation", "build_to_sell", "build_to_rent", "other"],"subscription_status": ["trialing", "active", "past_due", "unpaid", "cancelled", "expired"],"workspace_kind": ["person", "family", "partnership", "investor", "small_business"]
          }
        }
} as const
