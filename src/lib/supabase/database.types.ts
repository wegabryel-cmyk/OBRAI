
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
            "admin_audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"data": Json | null,"id": number,"justification": string,"target_id": string | null,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"data"?: Json | null,"id"?: never,"justification": string,"target_id"?: string | null,"target_type": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"data"?: Json | null,"id"?: never,"justification"?: string,"target_id"?: string | null,"target_type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_credit_grants": {
                  Row: {
                    "created_at": string,"created_by": string | null,"credits": number,"id": string,"month": string,"reason": string | null,"source": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"credits": number,"id"?: string,"month": string,"reason"?: string | null,"source": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"credits"?: number,"id"?: string,"month"?: string,"reason"?: string | null,"source"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_credit_grants_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_messages": {
                  Row: {
                    "channel": Database["public"]['Enums']["assistant_channel"],"content": string,"created_at": string,"id": string,"pending_action_ids": (string)[] | null,"role": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel"?: Database["public"]['Enums']["assistant_channel"],"content": string,"created_at"?: string,"id"?: string,"pending_action_ids"?: (string)[] | null,"role": string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["assistant_channel"],"content"?: string,"created_at"?: string,"id"?: string,"pending_action_ids"?: (string)[] | null,"role"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_messages_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_pending_actions": {
                  Row: {
                    "channel": Database["public"]['Enums']["assistant_channel"],"confirmed_at": string | null,"created_at": string,"expires_at": string,"id": string,"kind": Database["public"]['Enums']["pending_action_kind"],"payload": NonNullable<Json>,"payload_hash": string | null,"project_id": string | null,"result_ids": (string)[] | null,"status": Database["public"]['Enums']["pending_action_status"],"summary": string,"supersedes_id": string | null,"user_id": string,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel"?: Database["public"]['Enums']["assistant_channel"],"confirmed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["pending_action_kind"],"payload": NonNullable<Json>,"payload_hash"?: never,"project_id"?: string | null,"result_ids"?: (string)[] | null,"status"?: Database["public"]['Enums']["pending_action_status"],"summary": string,"supersedes_id"?: string | null,"user_id": string,"version"?: number,"workspace_id": string
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["assistant_channel"],"confirmed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["pending_action_kind"],"payload"?: NonNullable<Json>,"payload_hash"?: never,"project_id"?: string | null,"result_ids"?: (string)[] | null,"status"?: Database["public"]['Enums']["pending_action_status"],"summary"?: string,"supersedes_id"?: string | null,"user_id"?: string,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_pending_actions_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "ai_pending_actions_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "ai_pending_actions_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: false
      referencedRelation: "ai_pending_actions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_pending_actions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "credits_used": number,"input_tokens": number,"month": string,"output_tokens": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "credits_used"?: number,"input_tokens"?: number,"month": string,"output_tokens"?: number,"workspace_id": string
                  }
                  Update: {
                    "credits_used"?: number,"input_tokens"?: number,"month"?: string,"output_tokens"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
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
                },"billing_charges": {
                  Row: {
                    "amount_cents": number,"billing_type": string,"coupon_code": string | null,"created_at": string,"created_by": string | null,"discount_cents": number,"due_date": string | null,"id": string,"invoice_url": string | null,"kind": string,"paid_at": string | null,"plan_code": string,"provider": string,"provider_customer_id": string | null,"provider_payment_id": string | null,"provider_subscription_id": string | null,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"billing_type": string,"coupon_code"?: string | null,"created_at"?: string,"created_by"?: string | null,"discount_cents"?: number,"due_date"?: string | null,"id"?: string,"invoice_url"?: string | null,"kind": string,"paid_at"?: string | null,"plan_code": string,"provider"?: string,"provider_customer_id"?: string | null,"provider_payment_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"billing_type"?: string,"coupon_code"?: string | null,"created_at"?: string,"created_by"?: string | null,"discount_cents"?: number,"due_date"?: string | null,"id"?: string,"invoice_url"?: string | null,"kind"?: string,"paid_at"?: string | null,"plan_code"?: string,"provider"?: string,"provider_customer_id"?: string | null,"provider_payment_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_charges_coupon_code_fkey"
      columns: ["coupon_code"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "billing_charges_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "billing_charges_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_events": {
                  Row: {
                    "charge_id": string | null,"event_id": string,"event_type": string,"id": string,"payment_id": string | null,"provider": string,"received_at": string,"result": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "charge_id"?: string | null,"event_id": string,"event_type": string,"id"?: string,"payment_id"?: string | null,"provider"?: string,"received_at"?: string,"result"?: string | null
                  }
                  Update: {
                    "charge_id"?: string | null,"event_id"?: string,"event_type"?: string,"id"?: string,"payment_id"?: string | null,"provider"?: string,"received_at"?: string,"result"?: string | null
                  }
                  Relationships: [
                    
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
                },"coupons": {
                  Row: {
                    "active": boolean,"amount_off_cents": number | null,"code": string,"created_at": string,"description": string | null,"max_redemptions": number | null,"percent_off": number | null,"plan_codes": (string)[] | null,"redemptions": number,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"amount_off_cents"?: number | null,"code": string,"created_at"?: string,"description"?: string | null,"max_redemptions"?: number | null,"percent_off"?: number | null,"plan_codes"?: (string)[] | null,"redemptions"?: number,"valid_until"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"amount_off_cents"?: number | null,"code"?: string,"created_at"?: string,"description"?: string | null,"max_redemptions"?: number | null,"percent_off"?: number | null,"plan_codes"?: (string)[] | null,"redemptions"?: number,"valid_until"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"diary_entries": {
                  Row: {
                    "activities": string | null,"created_at": string,"created_by": string,"entry_date": string,"id": string,"materials_received": string | null,"materials_used": string | null,"notes": string | null,"occurrences": string | null,"project_id": string,"published_at": string | null,"services": string | null,"source": Database["public"]['Enums']["entry_source"],"status": Database["public"]['Enums']["diary_status"],"unforeseen": string | null,"updated_at": string,"weather": string | null,"workers_present": number | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activities"?: string | null,"created_at"?: string,"created_by": string,"entry_date": string,"id"?: string,"materials_received"?: string | null,"materials_used"?: string | null,"notes"?: string | null,"occurrences"?: string | null,"project_id": string,"published_at"?: string | null,"services"?: string | null,"source"?: Database["public"]['Enums']["entry_source"],"status"?: Database["public"]['Enums']["diary_status"],"unforeseen"?: string | null,"updated_at"?: string,"weather"?: string | null,"workers_present"?: number | null,"workspace_id": string
                  }
                  Update: {
                    "activities"?: string | null,"created_at"?: string,"created_by"?: string,"entry_date"?: string,"id"?: string,"materials_received"?: string | null,"materials_used"?: string | null,"notes"?: string | null,"occurrences"?: string | null,"project_id"?: string,"published_at"?: string | null,"services"?: string | null,"source"?: Database["public"]['Enums']["entry_source"],"status"?: Database["public"]['Enums']["diary_status"],"unforeseen"?: string | null,"updated_at"?: string,"weather"?: string | null,"workers_present"?: number | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "diary_entries_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "diary_entries_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "category": Database["public"]['Enums']["document_category"],"created_at": string,"deleted_at": string | null,"deleted_by": string | null,"diary_entry_id": string | null,"id": string,"mime_type": string,"name": string,"notes": string | null,"path": string,"project_id": string | null,"size_bytes": number,"supplier_id": string | null,"task_id": string | null,"uploaded_by": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: Database["public"]['Enums']["document_category"],"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"diary_entry_id"?: string | null,"id"?: string,"mime_type": string,"name": string,"notes"?: string | null,"path": string,"project_id"?: string | null,"size_bytes": number,"supplier_id"?: string | null,"task_id"?: string | null,"uploaded_by": string,"workspace_id": string
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["document_category"],"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"diary_entry_id"?: string | null,"id"?: string,"mime_type"?: string,"name"?: string,"notes"?: string | null,"path"?: string,"project_id"?: string | null,"size_bytes"?: number,"supplier_id"?: string | null,"task_id"?: string | null,"uploaded_by"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_diary_entry_id_project_id_fkey"
      columns: ["diary_entry_id","project_id"]
isOneToOne: false
      referencedRelation: "diary_entries"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "documents_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "documents_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "documents_supplier_id_workspace_id_fkey"
      columns: ["supplier_id","workspace_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "documents_task_id_project_id_fkey"
      columns: ["task_id","project_id"]
isOneToOne: false
      referencedRelation: "project_tasks"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "documents_task_id_project_id_fkey"
      columns: ["task_id","project_id"]
isOneToOne: false
      referencedRelation: "v_project_tasks"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "documents_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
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
      foreignKeyName: "entry_payments_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["account_id","workspace_id"]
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
      foreignKeyName: "financial_entries_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["account_id","workspace_id"]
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
      foreignKeyName: "financial_entries_from_account_id_workspace_id_fkey"
      columns: ["from_account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["account_id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_po_fk"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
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
                },"inventory_movements": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"kind": Database["public"]['Enums']["inventory_kind"],"material_id": string,"notes": string | null,"project_id": string,"quantity": number,"receipt_item_id": string | null,"stage_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"kind": Database["public"]['Enums']["inventory_kind"],"material_id": string,"notes"?: string | null,"project_id": string,"quantity": number,"receipt_item_id"?: string | null,"stage_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["inventory_kind"],"material_id"?: string,"notes"?: string | null,"project_id"?: string,"quantity"?: number,"receipt_item_id"?: string | null,"stage_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_material_id_workspace_id_fkey"
      columns: ["material_id","workspace_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "inventory_movements_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "inventory_movements_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "inventory_movements_receipt_item_id_workspace_id_fkey"
      columns: ["receipt_item_id","workspace_id"]
isOneToOne: false
      referencedRelation: "material_receipt_items"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "inventory_movements_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "inventory_movements_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "v_stage_finance"
      referencedColumns: ["stage_id","project_id"]
    }
                  ]
                },"material_receipt_items": {
                  Row: {
                    "id": string,"purchase_order_item_id": string,"quantity": number,"receipt_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"purchase_order_item_id": string,"quantity": number,"receipt_id": string,"workspace_id": string
                  }
                  Update: {
                    "id"?: string,"purchase_order_item_id"?: string,"quantity"?: number,"receipt_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "material_receipt_items_purchase_order_item_id_workspace_id_fkey"
      columns: ["purchase_order_item_id","workspace_id"]
isOneToOne: false
      referencedRelation: "purchase_order_items"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "material_receipt_items_receipt_id_workspace_id_fkey"
      columns: ["receipt_id","workspace_id"]
isOneToOne: false
      referencedRelation: "material_receipts"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"material_receipts": {
                  Row: {
                    "created_at": string,"created_by": string,"divergence": string | null,"id": string,"notes": string | null,"purchase_order_id": string,"received_on": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"divergence"?: string | null,"id"?: string,"notes"?: string | null,"purchase_order_id": string,"received_on"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"divergence"?: string | null,"id"?: string,"notes"?: string | null,"purchase_order_id"?: string,"received_on"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "material_receipts_purchase_order_id_workspace_id_fkey"
      columns: ["purchase_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"materials": {
                  Row: {
                    "created_at": string,"id": string,"min_quantity": number | null,"name": string,"unit": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"min_quantity"?: number | null,"name": string,"unit"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"min_quantity"?: number | null,"name"?: string,"unit"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "materials_workspace_id_fkey"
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
                },"notification_preferences": {
                  Row: {
                    "digest_hour": number,"due_soon_days": number,"enabled_types": (Database["public"]['Enums']["notification_type"])[],"in_app": boolean,"muted_until": string | null,"timezone": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "digest_hour"?: number,"due_soon_days"?: number,"enabled_types"?: (Database["public"]['Enums']["notification_type"])[],"in_app"?: boolean,"muted_until"?: string | null,"timezone"?: string,"updated_at"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "digest_hour"?: number,"due_soon_days"?: number,"enabled_types"?: (Database["public"]['Enums']["notification_type"])[],"in_app"?: boolean,"muted_until"?: string | null,"timezone"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_workspace_id_user_id_fkey"
      columns: ["workspace_id","user_id"]
isOneToOne: true
      referencedRelation: "workspace_members"
      referencedColumns: ["workspace_id","user_id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"dedupe_key": string,"id": string,"link": string | null,"project_id": string | null,"read_at": string | null,"title": string,"type": Database["public"]['Enums']["notification_type"],"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"dedupe_key": string,"id"?: string,"link"?: string | null,"project_id"?: string | null,"read_at"?: string | null,"title": string,"type": Database["public"]['Enums']["notification_type"],"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"dedupe_key"?: string,"id"?: string,"link"?: string | null,"project_id"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: Database["public"]['Enums']["notification_type"],"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "notifications_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "notifications_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "billing_interval": string,"code": string,"created_at": string,"duration_months": number | null,"features": (string)[],"is_active": boolean,"is_public": boolean,"limits": NonNullable<Json>,"name": string,"price_cents": number,"sort_order": number,"trial_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_interval": string,"code": string,"created_at"?: string,"duration_months"?: number | null,"features"?: (string)[],"is_active"?: boolean,"is_public"?: boolean,"limits": NonNullable<Json>,"name": string,"price_cents": number,"sort_order"?: number,"trial_days"?: number
                  }
                  Update: {
                    "billing_interval"?: string,"code"?: string,"created_at"?: string,"duration_months"?: number | null,"features"?: (string)[],"is_active"?: boolean,"is_public"?: boolean,"limits"?: NonNullable<Json>,"name"?: string,"price_cents"?: number,"sort_order"?: number,"trial_days"?: number
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"user_id"?: string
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
                },"project_tasks": {
                  Row: {
                    "assignee_name": string | null,"baseline_due": string | null,"baseline_start": string | null,"completed_at": string | null,"created_at": string,"created_by": string,"due_date": string | null,"id": string,"is_milestone": boolean,"name": string,"notes": string | null,"position": number,"priority": Database["public"]['Enums']["priority_level"],"progress": number,"project_id": string,"stage_id": string | null,"start_date": string | null,"status": Database["public"]['Enums']["task_status"],"updated_at": string,"worker_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_name"?: string | null,"baseline_due"?: string | null,"baseline_start"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by": string,"due_date"?: string | null,"id"?: string,"is_milestone"?: boolean,"name": string,"notes"?: string | null,"position"?: number,"priority"?: Database["public"]['Enums']["priority_level"],"progress"?: number,"project_id": string,"stage_id"?: string | null,"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"updated_at"?: string,"worker_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "assignee_name"?: string | null,"baseline_due"?: string | null,"baseline_start"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string,"due_date"?: string | null,"id"?: string,"is_milestone"?: boolean,"name"?: string,"notes"?: string | null,"position"?: number,"priority"?: Database["public"]['Enums']["priority_level"],"progress"?: number,"project_id"?: string,"stage_id"?: string | null,"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"updated_at"?: string,"worker_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_tasks_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "project_tasks_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "project_tasks_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "project_tasks_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "v_stage_finance"
      referencedColumns: ["stage_id","project_id"]
    },{
      foreignKeyName: "project_tasks_worker_id_workspace_id_fkey"
      columns: ["worker_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id","workspace_id"]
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
                },"purchase_order_items": {
                  Row: {
                    "description": string,"id": string,"material_id": string,"purchase_order_id": string,"quantity": number,"shopping_item_id": string | null,"unit": string,"unit_price_cents": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"id"?: string,"material_id": string,"purchase_order_id": string,"quantity": number,"shopping_item_id"?: string | null,"unit": string,"unit_price_cents": number,"workspace_id": string
                  }
                  Update: {
                    "description"?: string,"id"?: string,"material_id"?: string,"purchase_order_id"?: string,"quantity"?: number,"shopping_item_id"?: string | null,"unit"?: string,"unit_price_cents"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_order_items_material_id_workspace_id_fkey"
      columns: ["material_id","workspace_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_workspace_id_fkey"
      columns: ["purchase_order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "purchase_order_items_shopping_item_id_workspace_id_fkey"
      columns: ["shopping_item_id","workspace_id"]
isOneToOne: false
      referencedRelation: "shopping_items"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"purchase_orders": {
                  Row: {
                    "created_at": string,"created_by": string,"discount_cents": number,"expected_delivery": string | null,"freight_cents": number,"id": string,"invoice_path": string | null,"notes": string | null,"number": number,"project_id": string,"quotation_id": string | null,"status": Database["public"]['Enums']["po_status"],"supplier_id": string,"total_cents": number,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"discount_cents"?: number,"expected_delivery"?: string | null,"freight_cents"?: number,"id"?: string,"invoice_path"?: string | null,"notes"?: string | null,"number": number,"project_id": string,"quotation_id"?: string | null,"status"?: Database["public"]['Enums']["po_status"],"supplier_id": string,"total_cents": number,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"discount_cents"?: number,"expected_delivery"?: string | null,"freight_cents"?: number,"id"?: string,"invoice_path"?: string | null,"notes"?: string | null,"number"?: number,"project_id"?: string,"quotation_id"?: string | null,"status"?: Database["public"]['Enums']["po_status"],"supplier_id"?: string,"total_cents"?: number,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "purchase_orders_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "purchase_orders_quotation_id_workspace_id_fkey"
      columns: ["quotation_id","workspace_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "purchase_orders_quotation_id_workspace_id_fkey"
      columns: ["quotation_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_quotation_totals"
      referencedColumns: ["quotation_id","workspace_id"]
    },{
      foreignKeyName: "purchase_orders_supplier_id_workspace_id_fkey"
      columns: ["supplier_id","workspace_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"quotation_items": {
                  Row: {
                    "id": string,"quantity": number,"quotation_id": string,"shopping_item_id": string,"unit_price_cents": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"quantity": number,"quotation_id": string,"shopping_item_id": string,"unit_price_cents": number,"workspace_id": string
                  }
                  Update: {
                    "id"?: string,"quantity"?: number,"quotation_id"?: string,"shopping_item_id"?: string,"unit_price_cents"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotation_items_quotation_id_workspace_id_fkey"
      columns: ["quotation_id","workspace_id"]
isOneToOne: false
      referencedRelation: "quotations"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "quotation_items_quotation_id_workspace_id_fkey"
      columns: ["quotation_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_quotation_totals"
      referencedColumns: ["quotation_id","workspace_id"]
    },{
      foreignKeyName: "quotation_items_shopping_item_id_workspace_id_fkey"
      columns: ["shopping_item_id","workspace_id"]
isOneToOne: false
      referencedRelation: "shopping_items"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"quotations": {
                  Row: {
                    "created_at": string,"created_by": string,"delivery_days": number | null,"discount_cents": number,"freight_cents": number,"id": string,"notes": string | null,"payment_terms": string | null,"project_id": string,"status": Database["public"]['Enums']["quotation_status"],"supplier_id": string,"valid_until": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"delivery_days"?: number | null,"discount_cents"?: number,"freight_cents"?: number,"id"?: string,"notes"?: string | null,"payment_terms"?: string | null,"project_id": string,"status"?: Database["public"]['Enums']["quotation_status"],"supplier_id": string,"valid_until"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"delivery_days"?: number | null,"discount_cents"?: number,"freight_cents"?: number,"id"?: string,"notes"?: string | null,"payment_terms"?: string | null,"project_id"?: string,"status"?: Database["public"]['Enums']["quotation_status"],"supplier_id"?: string,"valid_until"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotations_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "quotations_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "quotations_supplier_id_workspace_id_fkey"
      columns: ["supplier_id","workspace_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"reminders": {
                  Row: {
                    "cancelled_at": string | null,"created_at": string,"id": string,"last_fired_at": string | null,"note": string | null,"project_id": string | null,"remind_at": string,"repeat": Database["public"]['Enums']["reminder_repeat"],"title": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"created_at"?: string,"id"?: string,"last_fired_at"?: string | null,"note"?: string | null,"project_id"?: string | null,"remind_at": string,"repeat"?: Database["public"]['Enums']["reminder_repeat"],"title": string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"created_at"?: string,"id"?: string,"last_fired_at"?: string | null,"note"?: string | null,"project_id"?: string | null,"remind_at"?: string,"repeat"?: Database["public"]['Enums']["reminder_repeat"],"title"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminders_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "reminders_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "reminders_workspace_id_user_id_fkey"
      columns: ["workspace_id","user_id"]
isOneToOne: false
      referencedRelation: "workspace_members"
      referencedColumns: ["workspace_id","user_id"]
    }
                  ]
                },"shopping_items": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"material_id": string | null,"name": string,"needed_by": string | null,"notes": string | null,"priority": Database["public"]['Enums']["priority_level"],"project_id": string,"quantity": number,"stage_id": string | null,"status": Database["public"]['Enums']["shopping_status"],"unit": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"material_id"?: string | null,"name": string,"needed_by"?: string | null,"notes"?: string | null,"priority"?: Database["public"]['Enums']["priority_level"],"project_id": string,"quantity": number,"stage_id"?: string | null,"status"?: Database["public"]['Enums']["shopping_status"],"unit"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"material_id"?: string | null,"name"?: string,"needed_by"?: string | null,"notes"?: string | null,"priority"?: Database["public"]['Enums']["priority_level"],"project_id"?: string,"quantity"?: number,"stage_id"?: string | null,"status"?: Database["public"]['Enums']["shopping_status"],"unit"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shopping_items_material_id_workspace_id_fkey"
      columns: ["material_id","workspace_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "shopping_items_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "shopping_items_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "shopping_items_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "shopping_items_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "v_stage_finance"
      referencedColumns: ["stage_id","project_id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"created_at": string,"current_period_end": string | null,"id": string,"pending_plan_code": string | null,"plan_code": string,"provider": string | null,"provider_customer_id": string | null,"provider_subscription_id": string | null,"status": Database["public"]['Enums']["subscription_status"],"trial_ends_at": string | null,"trial_used": boolean,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"pending_plan_code"?: string | null,"plan_code": string,"provider"?: string | null,"provider_customer_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"id"?: string,"pending_plan_code"?: string | null,"plan_code"?: string,"provider"?: string | null,"provider_customer_id"?: string | null,"provider_subscription_id"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_pending_plan_code_fkey"
      columns: ["pending_plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    },{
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
                    "archived_at": string | null,"category": string | null,"contact_name": string | null,"created_at": string,"document": string | null,"email": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"category"?: string | null,"contact_name"?: string | null,"created_at"?: string,"document"?: string | null,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"category"?: string | null,"contact_name"?: string | null,"created_at"?: string,"document"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"workspace_id"?: string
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
                },"task_dependencies": {
                  Row: {
                    "depends_on_id": string,"project_id": string,"task_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "depends_on_id": string,"project_id": string,"task_id": string,"workspace_id": string
                  }
                  Update: {
                    "depends_on_id"?: string,"project_id"?: string,"task_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_dependencies_depends_on_id_project_id_fkey"
      columns: ["depends_on_id","project_id"]
isOneToOne: false
      referencedRelation: "project_tasks"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "task_dependencies_depends_on_id_project_id_fkey"
      columns: ["depends_on_id","project_id"]
isOneToOne: false
      referencedRelation: "v_project_tasks"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "task_dependencies_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "task_dependencies_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "task_dependencies_task_id_project_id_fkey"
      columns: ["task_id","project_id"]
isOneToOne: false
      referencedRelation: "project_tasks"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "task_dependencies_task_id_project_id_fkey"
      columns: ["task_id","project_id"]
isOneToOne: false
      referencedRelation: "v_project_tasks"
      referencedColumns: ["id","project_id"]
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
                },"whatsapp_inbound": {
                  Row: {
                    "attempts": number,"body": NonNullable<Json>,"id": string,"last_error": string | null,"message_type": string,"next_attempt_at": string,"phone": string,"processed_at": string | null,"received_at": string,"status": Database["public"]['Enums']["job_status"],"wamid": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"body"?: NonNullable<Json>,"id"?: string,"last_error"?: string | null,"message_type": string,"next_attempt_at"?: string,"phone": string,"processed_at"?: string | null,"received_at"?: string,"status"?: Database["public"]['Enums']["job_status"],"wamid": string
                  }
                  Update: {
                    "attempts"?: number,"body"?: NonNullable<Json>,"id"?: string,"last_error"?: string | null,"message_type"?: string,"next_attempt_at"?: string,"phone"?: string,"processed_at"?: string | null,"received_at"?: string,"status"?: Database["public"]['Enums']["job_status"],"wamid"?: string
                  }
                  Relationships: [
                    
                  ]
                },"whatsapp_link_attempts": {
                  Row: {
                    "created_at": string,"id": number,"phone": string,"success": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"phone": string,"success": boolean
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"phone"?: string,"success"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"whatsapp_link_codes": {
                  Row: {
                    "code_hash": string,"created_at": string,"expires_at": string,"id": string,"used_at": string | null,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"created_at"?: string,"expires_at"?: string,"id"?: string,"used_at"?: string | null,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "code_hash"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"used_at"?: string | null,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "whatsapp_link_codes_workspace_id_user_id_fkey"
      columns: ["workspace_id","user_id"]
isOneToOne: false
      referencedRelation: "workspace_members"
      referencedColumns: ["workspace_id","user_id"]
    }
                  ]
                },"whatsapp_links": {
                  Row: {
                    "active_project_id": string | null,"created_at": string,"id": string,"last_message_at": string | null,"phone": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_project_id"?: string | null,"created_at"?: string,"id"?: string,"last_message_at"?: string | null,"phone": string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "active_project_id"?: string | null,"created_at"?: string,"id"?: string,"last_message_at"?: string | null,"phone"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "whatsapp_links_active_project_id_workspace_id_fkey"
      columns: ["active_project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "whatsapp_links_active_project_id_workspace_id_fkey"
      columns: ["active_project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "whatsapp_links_workspace_id_user_id_fkey"
      columns: ["workspace_id","user_id"]
isOneToOne: false
      referencedRelation: "workspace_members"
      referencedColumns: ["workspace_id","user_id"]
    }
                  ]
                },"whatsapp_outbound": {
                  Row: {
                    "attempts": number,"created_at": string,"id": string,"last_error": string | null,"next_attempt_at": string,"payload": NonNullable<Json>,"phone": string,"provider_message_id": string | null,"reply_to": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["job_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"last_error"?: string | null,"next_attempt_at"?: string,"payload": NonNullable<Json>,"phone": string,"provider_message_id"?: string | null,"reply_to"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"]
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"last_error"?: string | null,"next_attempt_at"?: string,"payload"?: NonNullable<Json>,"phone"?: string,"provider_message_id"?: string | null,"reply_to"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["job_status"]
                  }
                  Relationships: [
                    
                  ]
                },"worker_attendance": {
                  Row: {
                    "created_at": string,"created_by": string,"id": string,"notes": string | null,"payment_entry_id": string | null,"project_id": string,"status": Database["public"]['Enums']["attendance_status"],"work_date": string,"worker_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"id"?: string,"notes"?: string | null,"payment_entry_id"?: string | null,"project_id": string,"status"?: Database["public"]['Enums']["attendance_status"],"work_date": string,"worker_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"id"?: string,"notes"?: string | null,"payment_entry_id"?: string | null,"project_id"?: string,"status"?: Database["public"]['Enums']["attendance_status"],"work_date"?: string,"worker_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_attendance_payment_entry_id_workspace_id_fkey"
      columns: ["payment_entry_id","workspace_id"]
isOneToOne: false
      referencedRelation: "financial_entries"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "worker_attendance_payment_entry_id_workspace_id_fkey"
      columns: ["payment_entry_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_entries"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "worker_attendance_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "worker_attendance_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "worker_attendance_worker_id_workspace_id_fkey"
      columns: ["worker_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"workers": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"daily_rate_cents": number | null,"document": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"pix_key": string | null,"trade": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"daily_rate_cents"?: number | null,"document"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"pix_key"?: string | null,"trade"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"daily_rate_cents"?: number | null,"document"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"pix_key"?: string | null,"trade"?: string | null,"workspace_id"?: string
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
            "v_account_balances": {
                  Row: {
                    "account_id": string | null,"archived_at": string | null,"balance_cents": number | null,"kind": Database["public"]['Enums']["account_kind"] | null,"name": string | null,"opening_balance_cents": number | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "account_id"?: string | null,"archived_at"?: string | null,"balance_cents"?: never,"kind"?: Database["public"]['Enums']["account_kind"] | null,"name"?: string | null,"opening_balance_cents"?: number | null,"workspace_id"?: string | null
                         }
                        Update: {
                           "account_id"?: string | null,"archived_at"?: string | null,"balance_cents"?: never,"kind"?: Database["public"]['Enums']["account_kind"] | null,"name"?: string | null,"opening_balance_cents"?: number | null,"workspace_id"?: string | null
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
                },"v_entries": {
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
      foreignKeyName: "financial_entries_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["account_id","workspace_id"]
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
      foreignKeyName: "financial_entries_from_account_id_workspace_id_fkey"
      columns: ["from_account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_account_balances"
      referencedColumns: ["account_id","workspace_id"]
    },{
      foreignKeyName: "financial_entries_po_fk"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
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
                },"v_inventory": {
                  Row: {
                    "balance": number | null,"last_movement_at": string | null,"material_id": string | null,"name": string | null,"project_id": string | null,"total_in": number | null,"total_out": number | null,"unit": string | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_material_id_workspace_id_fkey"
      columns: ["material_id","workspace_id"]
isOneToOne: false
      referencedRelation: "materials"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "inventory_movements_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "inventory_movements_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    }
                  ]
                },"v_price_history": {
                  Row: {
                    "date": string | null,"item": string | null,"project_id": string | null,"quantity": number | null,"source": string | null,"supplier_id": string | null,"supplier_name": string | null,"unit": string | null,"unit_price_cents": number | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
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
                },"v_project_tasks": {
                  Row: {
                    "assignee_name": string | null,"baseline_due": string | null,"baseline_start": string | null,"completed_at": string | null,"created_at": string | null,"created_by": string | null,"due_date": string | null,"id": string | null,"is_milestone": boolean | null,"is_overdue": boolean | null,"name": string | null,"notes": string | null,"pending_dependencies": number | null,"position": number | null,"priority": Database["public"]['Enums']["priority_level"] | null,"progress": number | null,"project_id": string | null,"slip_days": number | null,"stage_id": string | null,"start_date": string | null,"status": Database["public"]['Enums']["task_status"] | null,"updated_at": string | null,"worker_id": string | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "assignee_name"?: string | null,"baseline_due"?: string | null,"baseline_start"?: string | null,"completed_at"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"due_date"?: string | null,"id"?: string | null,"is_milestone"?: boolean | null,"is_overdue"?: never,"name"?: string | null,"notes"?: string | null,"pending_dependencies"?: never,"position"?: number | null,"priority"?: Database["public"]['Enums']["priority_level"] | null,"progress"?: number | null,"project_id"?: string | null,"slip_days"?: never,"stage_id"?: string | null,"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"] | null,"updated_at"?: string | null,"worker_id"?: string | null,"workspace_id"?: string | null
                         }
                        Update: {
                           "assignee_name"?: string | null,"baseline_due"?: string | null,"baseline_start"?: string | null,"completed_at"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"due_date"?: string | null,"id"?: string | null,"is_milestone"?: boolean | null,"is_overdue"?: never,"name"?: string | null,"notes"?: string | null,"pending_dependencies"?: never,"position"?: number | null,"priority"?: Database["public"]['Enums']["priority_level"] | null,"progress"?: number | null,"project_id"?: string | null,"slip_days"?: never,"stage_id"?: string | null,"start_date"?: string | null,"status"?: Database["public"]['Enums']["task_status"] | null,"updated_at"?: string | null,"worker_id"?: string | null,"workspace_id"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "project_tasks_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "project_tasks_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "project_tasks_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id","project_id"]
    },{
      foreignKeyName: "project_tasks_stage_id_project_id_fkey"
      columns: ["stage_id","project_id"]
isOneToOne: false
      referencedRelation: "v_stage_finance"
      referencedColumns: ["stage_id","project_id"]
    },{
      foreignKeyName: "project_tasks_worker_id_workspace_id_fkey"
      columns: ["worker_id","workspace_id"]
isOneToOne: false
      referencedRelation: "workers"
      referencedColumns: ["id","workspace_id"]
    }
                  ]
                },"v_quotation_totals": {
                  Row: {
                    "delivery_days": number | null,"discount_cents": number | null,"freight_cents": number | null,"item_count": number | null,"items_cents": number | null,"payment_terms": string | null,"project_id": string | null,"quotation_id": string | null,"status": Database["public"]['Enums']["quotation_status"] | null,"supplier_id": string | null,"total_cents": number | null,"valid_until": string | null,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "quotations_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "quotations_project_id_workspace_id_fkey"
      columns: ["project_id","workspace_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","workspace_id"]
    },{
      foreignKeyName: "quotations_supplier_id_workspace_id_fkey"
      columns: ["supplier_id","workspace_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id","workspace_id"]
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
"admin_grant_ai_credits":
{ Args: { "p_credits": number,"p_justification": string,"p_workspace": string }; Returns: undefined
                           },
"admin_list_subscriptions":
{ Args: Record<PropertyKey, never>; Returns: {
              "ai_credits_month": number,"cancel_at_period_end": boolean,"current_period_end": string,"members": number,"owner_email": string,"plan_code": string,"projects": number,"status": Database["public"]['Enums']["subscription_status"],"workspace_id": string,"workspace_name": string
            }[]
                           },
"admin_metrics":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_update_plan":
{ Args: { "p_code": string,"p_is_active": boolean,"p_justification": string,"p_limits": Json,"p_price_cents": number,"p_trial_days": number }; Returns: undefined
                           },
"admin_upsert_coupon":
{ Args: { "p_active": boolean,"p_amount_cents": number,"p_code": string,"p_description": string,"p_justification": string,"p_max": number,"p_percent": number,"p_plans": (string)[],"p_valid_until": string }; Returns: undefined
                           },
"am_i_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"apply_billing_event":
{ Args: { "p_event": string,"p_event_id": string,"p_payment": Json }; Returns: string
                           },
"attach_checkout":
{ Args: { "p_charge": string,"p_customer": string,"p_invoice_url": string,"p_payment": string,"p_subscription": string }; Returns: undefined
                           },
"check_rate_limit":
{ Args: { "p_bucket": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"claim_whatsapp_inbound":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"body": NonNullable<Json>,
"id": string,
"last_error": string | null,
"message_type": string,
"next_attempt_at": string,
"phone": string,
"processed_at": string | null,
"received_at": string,
"status": Database["public"]['Enums']["job_status"],
"wamid": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "whatsapp_inbound"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_whatsapp_outbound":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"created_at": string,
"id": string,
"last_error": string | null,
"next_attempt_at": string,
"payload": NonNullable<Json>,
"phone": string,
"provider_message_id": string | null,
"reply_to": string | null,
"sent_at": string | null,
"status": Database["public"]['Enums']["job_status"]
            }[]
                          SetofOptions: {
        from: "*"
        to: "whatsapp_outbound"
        isOneToOne: false
        isSetofReturn: true
      } },
"complete_onboarding":
{ Args: { "p": Json }; Returns: Json
                           },
"confirm_pending_action":
{ Args: { "p_hash": string,"p_id": string }; Returns: (string)[]
                           },
"consume_ai_credit":
{ Args: { "p_workspace": string }; Returns: boolean
                           },
"consume_whatsapp_link_code":
{ Args: { "p_code": string,"p_phone": string }; Returns: string
                           },
"create_purchase_order":
{ Args: { "p_billing": Json,"p_expected_delivery": string,"p_quotation": string }; Returns: string
                           },
"create_reminder":
{ Args: { "p_local": string,"p_note": string,"p_project": string,"p_repeat": Database["public"]['Enums']["reminder_repeat"],"p_title": string,"p_workspace": string }; Returns: string
                           },
"create_whatsapp_link_code":
{ Args: { "p_workspace": string }; Returns: string
                           },
"create_workspace":
{ Args: { "p_kind"?: Database["public"]['Enums']["workspace_kind"],"p_name": string }; Returns: string
                           },
"expire_subscriptions":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"find_possible_duplicates":
{ Args: { "p_amount_cents": number,"p_date": string,"p_project": string,"p_workspace": string }; Returns: {
              "amount_cents": number,"competence_date": string,"description": string,"id": string
            }[]
                           },
"finish_whatsapp_job":
{ Args: { "p_error"?: string,"p_id": string,"p_ok": boolean,"p_provider_id"?: string,"p_table": string }; Returns: undefined
                           },
"generate_notifications":
{ Args: { "p_now"?: string }; Returns: number
                           },
"pay_worker_attendance":
{ Args: { "p_account": string,"p_amount_cents": number,"p_attendance_ids": (string)[],"p_method": string,"p_notes": string,"p_paid": boolean,"p_paid_on": string,"p_project": string,"p_worker": string }; Returns: string
                           },
"purge_whatsapp_history":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"receive_purchase_order":
{ Args: { "p_divergence": string,"p_items": Json,"p_notes": string,"p_po": string,"p_received_on": string }; Returns: string
                           },
"record_ai_tokens":
{ Args: { "p_input": number,"p_output": number,"p_workspace": string }; Returns: undefined
                           },
"record_entry":
{ Args: { "p": Json }; Returns: (string)[]
                           },
"request_subscription_cancel":
{ Args: { "p_workspace": string }; Returns: {
              "cancel_at_period_end": boolean,
"created_at": string,
"current_period_end": string | null,
"id": string,
"pending_plan_code": string | null,
"plan_code": string,
"provider": string | null,
"provider_customer_id": string | null,
"provider_subscription_id": string | null,
"status": Database["public"]['Enums']["subscription_status"],
"trial_ends_at": string | null,
"trial_used": boolean,
"updated_at": string,
"workspace_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "subscriptions"
        isOneToOne: true
        isSetofReturn: false
      } },
"requeue_stale_whatsapp_jobs":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"reset_schedule_baseline":
{ Args: { "p_project": string,"p_reason": string }; Returns: number
                           },
"revise_budget":
{ Args: { "p_budget_cents": number,"p_contingency_cents": number,"p_project": string,"p_reason": string,"p_stages": Json }; Returns: number
                           },
"revise_pending_action":
{ Args: { "p_payload": Json,"p_previous": string,"p_summary": string }; Returns: string
                           },
"revoke_workspace_member":
{ Args: { "p_user": string,"p_workspace": string }; Returns: undefined
                           },
"set_material_minimum":
{ Args: { "p_material": string,"p_min": number }; Returns: undefined
                           },
"start_checkout":
{ Args: { "p_billing_type": string,"p_coupon"?: string,"p_plan": string,"p_workspace": string }; Returns: {
              "amount_cents": number,
"billing_type": string,
"coupon_code": string | null,
"created_at": string,
"created_by": string | null,
"discount_cents": number,
"due_date": string | null,
"id": string,
"invoice_url": string | null,
"kind": string,
"paid_at": string | null,
"plan_code": string,
"provider": string,
"provider_customer_id": string | null,
"provider_payment_id": string | null,
"provider_subscription_id": string | null,
"status": string,
"updated_at": string,
"workspace_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "billing_charges"
        isOneToOne: true
        isSetofReturn: false
      } },
"start_trial":
{ Args: { "p_plan": string,"p_workspace": string }; Returns: undefined
                           },
"transfer_stage_budget":
{ Args: { "p_amount_cents": number,"p_from_stage": string,"p_project": string,"p_reason": string,"p_to_stage": string }; Returns: number
                           },
"workspace_storage_usage":
{ Args: { "p_workspace": string }; Returns: {
              "limit_bytes": number,"used_bytes": number
            }[]
                           }
          }
          Enums: {
            "account_kind": "checking"|"savings"|"cash"|"credit_card"|"other","assistant_channel": "web"|"whatsapp","attendance_status": "present"|"half_day"|"absent","diary_status": "draft"|"published","document_category": "architectural"|"structural"|"electrical"|"plumbing"|"contract"|"permit"|"art_rrt"|"invoice"|"receipt"|"quote"|"proof"|"photo"|"warranty"|"manual"|"video"|"audio"|"other","entry_kind": "expense"|"income"|"contribution"|"refund"|"transfer","entry_source": "app"|"whatsapp"|"web_assistant"|"import"|"automation","inventory_kind": "receipt"|"consumption"|"adjustment"|"return","job_status": "queued"|"processing"|"done"|"failed"|"dead","member_role": "owner"|"admin"|"partner"|"collaborator"|"foreman"|"engineer"|"viewer","member_status": "active"|"revoked","notification_type": "payment_due_soon"|"payment_overdue"|"delivery_due_soon"|"delivery_late"|"stock_low"|"task_overdue"|"budget_near_limit"|"budget_exceeded"|"reminder"|"weekly_summary"|"monthly_summary","payment_method": "pix"|"cash"|"debit_card"|"credit_card"|"bank_slip"|"bank_transfer"|"check"|"other","pending_action_kind": "expense"|"income"|"contribution"|"payment"|"shopping_item"|"diary"|"task","pending_action_status": "pending"|"confirmed"|"cancelled"|"expired"|"superseded","po_status": "open"|"partially_received"|"received"|"cancelled","priority_level": "low"|"normal"|"high"|"urgent","project_situation": "planning"|"not_started"|"in_progress"|"finishing","project_status": "planning"|"in_progress"|"paused"|"finishing"|"completed"|"archived"|"cancelled","project_type": "residential_construction"|"residential_renovation"|"commercial_construction"|"commercial_renovation"|"build_to_sell"|"build_to_rent"|"other","quotation_status": "open"|"selected"|"rejected","reminder_repeat": "none"|"daily"|"weekly"|"monthly","shopping_status": "pending"|"quoting"|"approved"|"purchased"|"partially_received"|"received"|"cancelled","subscription_status": "trialing"|"active"|"past_due"|"unpaid"|"cancelled"|"expired","task_status": "not_started"|"in_progress"|"blocked"|"done"|"cancelled","workspace_kind": "person"|"family"|"partnership"|"investor"|"small_business"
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
            "account_kind": ["checking", "savings", "cash", "credit_card", "other"],"assistant_channel": ["web", "whatsapp"],"attendance_status": ["present", "half_day", "absent"],"diary_status": ["draft", "published"],"document_category": ["architectural", "structural", "electrical", "plumbing", "contract", "permit", "art_rrt", "invoice", "receipt", "quote", "proof", "photo", "warranty", "manual", "video", "audio", "other"],"entry_kind": ["expense", "income", "contribution", "refund", "transfer"],"entry_source": ["app", "whatsapp", "web_assistant", "import", "automation"],"inventory_kind": ["receipt", "consumption", "adjustment", "return"],"job_status": ["queued", "processing", "done", "failed", "dead"],"member_role": ["owner", "admin", "partner", "collaborator", "foreman", "engineer", "viewer"],"member_status": ["active", "revoked"],"notification_type": ["payment_due_soon", "payment_overdue", "delivery_due_soon", "delivery_late", "stock_low", "task_overdue", "budget_near_limit", "budget_exceeded", "reminder", "weekly_summary", "monthly_summary"],"payment_method": ["pix", "cash", "debit_card", "credit_card", "bank_slip", "bank_transfer", "check", "other"],"pending_action_kind": ["expense", "income", "contribution", "payment", "shopping_item", "diary", "task"],"pending_action_status": ["pending", "confirmed", "cancelled", "expired", "superseded"],"po_status": ["open", "partially_received", "received", "cancelled"],"priority_level": ["low", "normal", "high", "urgent"],"project_situation": ["planning", "not_started", "in_progress", "finishing"],"project_status": ["planning", "in_progress", "paused", "finishing", "completed", "archived", "cancelled"],"project_type": ["residential_construction", "residential_renovation", "commercial_construction", "commercial_renovation", "build_to_sell", "build_to_rent", "other"],"quotation_status": ["open", "selected", "rejected"],"reminder_repeat": ["none", "daily", "weekly", "monthly"],"shopping_status": ["pending", "quoting", "approved", "purchased", "partially_received", "received", "cancelled"],"subscription_status": ["trialing", "active", "past_due", "unpaid", "cancelled", "expired"],"task_status": ["not_started", "in_progress", "blocked", "done", "cancelled"],"workspace_kind": ["person", "family", "partnership", "investor", "small_business"]
          }
        }
} as const
