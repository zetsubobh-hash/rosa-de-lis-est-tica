export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      anamnesis: {
        Row: {
          alergias: string[] | null
          alergias_outras: string | null
          alimentacao: string | null
          area_tratada: string | null
          assinatura_cliente: string | null
          assinatura_profissional: string | null
          atividade_fisica: string | null
          autorizacao_imagem: boolean | null
          avaliacao_corporal: string | null
          cirurgias: string | null
          condicoes_esteticas: string[] | null
          condicoes_esteticas_outras: string | null
          consentimento_informado: boolean | null
          consumo_agua: string | null
          consumo_alcool: string | null
          created_at: string
          data_assinatura: string | null
          disturbios_hormonais: boolean | null
          disturbios_hormonais_detalhe: string | null
          doencas: string[] | null
          doencas_outras: string | null
          fototipo: string | null
          gestante_amamentando: string | null
          grau_sensibilidade: string | null
          id: string
          medicamentos: string | null
          motivo_consulta: string | null
          nivel_estresse: string | null
          observacoes: string | null
          partner_id: string | null
          problemas_pele: string[] | null
          problemas_pele_outros: string | null
          qualidade_sono: string | null
          tabagismo: string | null
          tempo_queixa: string | null
          tipo_pele: string | null
          tratamentos_anteriores: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alergias?: string[] | null
          alergias_outras?: string | null
          alimentacao?: string | null
          area_tratada?: string | null
          assinatura_cliente?: string | null
          assinatura_profissional?: string | null
          atividade_fisica?: string | null
          autorizacao_imagem?: boolean | null
          avaliacao_corporal?: string | null
          cirurgias?: string | null
          condicoes_esteticas?: string[] | null
          condicoes_esteticas_outras?: string | null
          consentimento_informado?: boolean | null
          consumo_agua?: string | null
          consumo_alcool?: string | null
          created_at?: string
          data_assinatura?: string | null
          disturbios_hormonais?: boolean | null
          disturbios_hormonais_detalhe?: string | null
          doencas?: string[] | null
          doencas_outras?: string | null
          fototipo?: string | null
          gestante_amamentando?: string | null
          grau_sensibilidade?: string | null
          id?: string
          medicamentos?: string | null
          motivo_consulta?: string | null
          nivel_estresse?: string | null
          observacoes?: string | null
          partner_id?: string | null
          problemas_pele?: string[] | null
          problemas_pele_outros?: string | null
          qualidade_sono?: string | null
          tabagismo?: string | null
          tempo_queixa?: string | null
          tipo_pele?: string | null
          tratamentos_anteriores?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          alergias?: string[] | null
          alergias_outras?: string | null
          alimentacao?: string | null
          area_tratada?: string | null
          assinatura_cliente?: string | null
          assinatura_profissional?: string | null
          atividade_fisica?: string | null
          autorizacao_imagem?: boolean | null
          avaliacao_corporal?: string | null
          cirurgias?: string | null
          condicoes_esteticas?: string[] | null
          condicoes_esteticas_outras?: string | null
          consentimento_informado?: boolean | null
          consumo_agua?: string | null
          consumo_alcool?: string | null
          created_at?: string
          data_assinatura?: string | null
          disturbios_hormonais?: boolean | null
          disturbios_hormonais_detalhe?: string | null
          doencas?: string[] | null
          doencas_outras?: string | null
          fototipo?: string | null
          gestante_amamentando?: string | null
          grau_sensibilidade?: string | null
          id?: string
          medicamentos?: string | null
          motivo_consulta?: string | null
          nivel_estresse?: string | null
          observacoes?: string | null
          partner_id?: string | null
          problemas_pele?: string[] | null
          problemas_pele_outros?: string | null
          qualidade_sono?: string | null
          tabagismo?: string | null
          tempo_queixa?: string | null
          tipo_pele?: string | null
          tratamentos_anteriores?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anamnesis_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      app_access_control: {
        Row: {
          created_at: string
          enabled: boolean
          id: boolean
          invoice_notice_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: boolean
          invoice_notice_enabled?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: boolean
          invoice_notice_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      appointments: {
        Row: {
          appointment_date: string
          appointment_time: string
          created_at: string
          id: string
          notes: string | null
          partner_id: string | null
          plan_id: string | null
          reminder_sent: boolean
          room_number: number
          service_slug: string
          service_title: string
          session_number: number | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          appointment_time: string
          created_at?: string
          id?: string
          notes?: string | null
          partner_id?: string | null
          plan_id?: string | null
          reminder_sent?: boolean
          room_number?: number
          service_slug: string
          service_title: string
          session_number?: number | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          appointment_date?: string
          appointment_time?: string
          created_at?: string
          id?: string
          notes?: string | null
          partner_id?: string | null
          plan_id?: string | null
          reminder_sent?: boolean
          room_number?: number
          service_slug?: string
          service_title?: string
          session_number?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "client_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: string
          ip_address: string | null
          user_id: string
          user_name: string
          user_role: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          user_id: string
          user_name?: string
          user_role?: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          user_id?: string
          user_name?: string
          user_role?: string
        }
        Relationships: []
      }
      cash_expenses: {
        Row: {
          amount_cents: number
          category: string
          created_at: string
          created_by: string | null
          description: string
          expense_date: string
          id: string
          notes: string | null
          payment_method: string
          receipt_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expense_date?: string
          id?: string
          notes?: string | null
          payment_method?: string
          receipt_url?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expense_date?: string
          id?: string
          notes?: string | null
          payment_method?: string
          receipt_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      client_plans: {
        Row: {
          appointment_id: string | null
          completed_sessions: number
          created_at: string
          created_by: string
          created_by_user_id: string | null
          id: string
          notes: string | null
          plan_name: string
          service_slug: string
          service_title: string
          status: string
          total_sessions: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          completed_sessions?: number
          created_at?: string
          created_by?: string
          created_by_user_id?: string | null
          id?: string
          notes?: string | null
          plan_name: string
          service_slug: string
          service_title: string
          status?: string
          total_sessions?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          appointment_id?: string | null
          completed_sessions?: number
          created_at?: string
          created_by?: string
          created_by_user_id?: string | null
          id?: string
          notes?: string | null
          plan_name?: string
          service_slug?: string
          service_title?: string
          status?: string
          total_sessions?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          expires_at: string
          id: string
          is_used: boolean
          used_appointment_id: string | null
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expires_at: string
          id?: string
          is_used?: boolean
          used_appointment_id?: string | null
          used_at?: string | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string
          id?: string
          is_used?: boolean
          used_appointment_id?: string | null
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      evolution_archive_import_jobs: {
        Row: {
          connected: boolean
          created_at: string
          instance: string
          last_error: string | null
          lock_token: string | null
          lock_until: string | null
          next_page: number
          saved_count: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connected?: boolean
          created_at?: string
          instance: string
          last_error?: string | null
          lock_token?: string | null
          lock_until?: string | null
          next_page?: number
          saved_count?: number
          status?: string
          updated_at?: string
        }
        Update: {
          connected?: boolean
          created_at?: string
          instance?: string
          last_error?: string | null
          lock_token?: string | null
          lock_until?: string | null
          next_page?: number
          saved_count?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      evolution_audio_checks: {
        Row: {
          checked_at: string
          instance: string
          jid: string
          message_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          instance: string
          jid: string
          message_id: string
          status?: string
        }
        Update: {
          checked_at?: string
          instance?: string
          jid?: string
          message_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "evolution_audio_checks_instance_jid_message_id_fkey"
            columns: ["instance", "jid", "message_id"]
            isOneToOne: true
            referencedRelation: "evolution_message_archive"
            referencedColumns: ["instance", "jid", "message_id"]
          },
        ]
      }
      evolution_chat_archive: {
        Row: {
          avatar_url: string | null
          created_at: string
          instance: string
          jid: string
          last_message: Json | null
          last_timestamp: number
          name: string
          phone: string | null
          phone_verified: boolean
          unread: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          instance: string
          jid: string
          last_message?: Json | null
          last_timestamp?: number
          name: string
          phone?: string | null
          phone_verified?: boolean
          unread?: number
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          instance?: string
          jid?: string
          last_message?: Json | null
          last_timestamp?: number
          name?: string
          phone?: string | null
          phone_verified?: boolean
          unread?: number
          updated_at?: string
        }
        Relationships: []
      }
      evolution_conversation_labels: {
        Row: {
          created_at: string
          display_name: string
          display_phone: string
          incoming_name: string
          instance: string
          jid: string
          outgoing_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          display_phone?: string
          incoming_name?: string
          instance: string
          jid: string
          outgoing_name?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          display_phone?: string
          incoming_name?: string
          instance?: string
          jid?: string
          outgoing_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      evolution_instances: {
        Row: {
          api_key: string
          api_url: string
          created_at: string
          id: string
          instance_name: string
          is_active: boolean
          msgs_per_cycle: number
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          api_url: string
          created_at?: string
          id?: string
          instance_name: string
          is_active?: boolean
          msgs_per_cycle?: number
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          api_key?: string
          api_url?: string
          created_at?: string
          id?: string
          instance_name?: string
          is_active?: boolean
          msgs_per_cycle?: number
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      evolution_message_archive: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          deleted_at: string | null
          instance: string
          jid: string
          message_id: string
          message_timestamp: number
          search_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          instance: string
          jid: string
          message_id: string
          message_timestamp?: number
          search_text?: never
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          instance?: string
          jid?: string
          message_id?: string
          message_timestamp?: number
          search_text?: never
          updated_at?: string
        }
        Relationships: []
      }
      evolution_verified_audio: {
        Row: {
          converted: boolean
          created_at: string
          instance: string
          jid: string
          message_id: string
          updated_at: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          converted?: boolean
          created_at?: string
          instance: string
          jid: string
          message_id: string
          updated_at?: string
          verified_at?: string
        }
        Update: {
          converted?: boolean
          created_at?: string
          instance?: string
          jid?: string
          message_id?: string
          updated_at?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "evolution_verified_audio_instance_jid_message_id_fkey"
            columns: ["instance", "jid", "message_id"]
            isOneToOne: true
            referencedRelation: "evolution_message_archive"
            referencedColumns: ["instance", "jid", "message_id"]
          },
        ]
      }
      internal_notice_reads: {
        Row: {
          dismissed_at: string
          notice_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dismissed_at?: string
          notice_id: string
          user_id?: string
        }
        Update: {
          dismissed_at?: string
          notice_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_notice_reads_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "internal_notices"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_notices: {
        Row: {
          created_at: string
          created_by: string
          dismissed_at: string | null
          frequency: string
          id: string
          is_active: boolean
          message: string
          recipient_user_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          dismissed_at?: string | null
          frequency?: string
          id?: string
          is_active?: boolean
          message: string
          recipient_user_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          dismissed_at?: string | null
          frequency?: string
          id?: string
          is_active?: boolean
          message?: string
          recipient_user_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      page_views: {
        Row: {
          created_at: string
          id: string
          path: string
          referrer: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          path: string
          referrer?: string | null
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          path?: string
          referrer?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      partner_payments: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          description: string
          id: string
          paid_at: string
          partner_id: string
          reference_month: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          paid_at?: string
          partner_id: string
          reference_month: string
          type?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          paid_at?: string
          partner_id?: string
          reference_month?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_payments_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_services: {
        Row: {
          id: string
          partner_id: string
          service_slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          partner_id: string
          service_slug: string
        }
        Update: {
          id?: string
          partner_id?: string
          service_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_services_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          avatar_url: string | null
          can_cancel: boolean
          can_complete: boolean
          can_create_appointments: boolean
          can_manage_agenda: boolean
          can_reschedule: boolean
          commission_pct: number
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          phone: string
          salary_cents: number
          updated_at: string
          user_id: string
          work_days: string[]
          work_end: string
          work_start: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          can_cancel?: boolean
          can_complete?: boolean
          can_create_appointments?: boolean
          can_manage_agenda?: boolean
          can_reschedule?: boolean
          commission_pct?: number
          created_at?: string
          full_name: string
          id?: string
          is_active?: boolean
          phone?: string
          salary_cents?: number
          updated_at?: string
          user_id: string
          work_days?: string[]
          work_end?: string
          work_start?: string
        }
        Update: {
          avatar_url?: string | null
          can_cancel?: boolean
          can_complete?: boolean
          can_create_appointments?: boolean
          can_manage_agenda?: boolean
          can_reschedule?: boolean
          commission_pct?: number
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string
          salary_cents?: number
          updated_at?: string
          user_id?: string
          work_days?: string[]
          work_end?: string
          work_start?: string
        }
        Relationships: []
      }
      password_reset_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          used: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          used?: boolean
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          used?: boolean
          user_id?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number | null
          appointment_id: string | null
          created_at: string
          external_id: string | null
          id: string
          metadata: Json | null
          method: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          appointment_id?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          metadata?: Json | null
          method: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number | null
          appointment_id?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          metadata?: Json | null
          method?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      procedure_photos: {
        Row: {
          appointment_id: string
          caption: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          storage_path: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          caption?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          appointment_id?: string
          caption?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          allow_welcome_roulette: boolean | null
          avatar_url: string | null
          birth_date: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          last_seen: string | null
          phone: string
          sex: string | null
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          allow_welcome_roulette?: boolean | null
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          last_seen?: string | null
          phone: string
          sex?: string | null
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          address?: string | null
          allow_welcome_roulette?: boolean | null
          avatar_url?: string | null
          birth_date?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          last_seen?: string | null
          phone?: string
          sex?: string | null
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      promo_campaigns: {
        Row: {
          audience_filter: NonNullable<Json>
          created_at: string
          current_instance_index: number
          finished_at: string | null
          id: string
          interval_seconds: number
          last_error: string | null
          message_template: string
          scheduled_at: string | null
          service_slug: string | null
          start_time: string
          started_at: string | null
          status: string
          title: string
          total_failed: number
          total_sent: number
          total_target: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_filter?: NonNullable<Json>
          created_at?: string
          current_instance_index?: number
          finished_at?: string | null
          id?: string
          interval_seconds?: number
          last_error?: string | null
          message_template?: string
          scheduled_at?: string | null
          service_slug?: string | null
          start_time?: string
          started_at?: string | null
          status?: string
          title: string
          total_failed?: number
          total_sent?: number
          total_target?: number
          updated_at?: string
        }
        Update: {
          audience_filter?: NonNullable<Json>
          created_at?: string
          current_instance_index?: number
          finished_at?: string | null
          id?: string
          interval_seconds?: number
          last_error?: string | null
          message_template?: string
          scheduled_at?: string | null
          service_slug?: string | null
          start_time?: string
          started_at?: string | null
          status?: string
          title?: string
          total_failed?: number
          total_sent?: number
          total_target?: number
          updated_at?: string
        }
        Relationships: []
      }
      promo_sends: {
        Row: {
          campaign_id: string
          created_at: string
          error_message: string | null
          id: string
          instance_id: string | null
          phone: string
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          instance_id?: string | null
          phone: string
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          instance_id?: string | null
          phone?: string
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promo_sends_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "promo_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_sends_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "evolution_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_unsubscribes: {
        Row: {
          created_at: string
          id: string
          phone: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phone: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          phone?: string
          user_id?: string | null
        }
        Relationships: []
      }
      service_gallery: {
        Row: {
          after_url: string
          before_url: string
          caption: string | null
          created_at: string
          id: string
          service_slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          after_url: string
          before_url: string
          caption?: string | null
          created_at?: string
          id?: string
          service_slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          after_url?: string
          before_url?: string
          caption?: string | null
          created_at?: string
          id?: string
          service_slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      service_prices: {
        Row: {
          id: string
          plan_name: string
          price_per_session_cents: number
          service_slug: string
          sessions: number
          total_price_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          plan_name: string
          price_per_session_cents?: number
          service_slug: string
          sessions?: number
          total_price_cents?: number
          updated_at?: string
        }
        Update: {
          id?: string
          plan_name?: string
          price_per_session_cents?: number
          service_slug?: string
          sessions?: number
          total_price_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          benefits: string[]
          created_at: string
          duration: string
          full_description: string
          gallery_enabled: boolean
          icon_name: string
          id: string
          image_url: string | null
          is_active: boolean
          price_label: string
          sessions_label: string
          short_description: string
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          benefits?: string[]
          created_at?: string
          duration?: string
          full_description?: string
          gallery_enabled?: boolean
          icon_name?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          price_label?: string
          sessions_label?: string
          short_description?: string
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          benefits?: string[]
          created_at?: string
          duration?: string
          full_description?: string
          gallery_enabled?: boolean
          icon_name?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          price_label?: string
          sessions_label?: string
          short_description?: string
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      site_themes: {
        Row: {
          colors: NonNullable<Json>
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colors?: NonNullable<Json>
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          colors?: NonNullable<Json>
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_projects: {
        Row: {
          character_sheet: Json | null
          created_at: string
          description: string | null
          duration_target: number
          error_message: string | null
          final_video_url: string | null
          generation_mode: string
          id: string
          narration_text: string | null
          status: string
          story_text: string | null
          style: string
          theme: string
          thumbnail_url: string | null
          title: string
          updated_at: string
          user_id: string
          vps_callback_url: string | null
          youtube_description: string | null
          youtube_tags: string[] | null
          youtube_title: string | null
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          character_sheet?: Json | null
          created_at?: string
          description?: string | null
          duration_target?: number
          error_message?: string | null
          final_video_url?: string | null
          generation_mode: string
          id?: string
          narration_text?: string | null
          status?: string
          story_text?: string | null
          style?: string
          theme: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          user_id: string
          vps_callback_url?: string | null
          youtube_description?: string | null
          youtube_tags?: string[] | null
          youtube_title?: string | null
          youtube_url?: string | null
        }
        Update: {
          character_sheet?: Json | null
          created_at?: string
          description?: string | null
          duration_target?: number
          error_message?: string | null
          final_video_url?: string | null
          generation_mode?: string
          id?: string
          narration_text?: string | null
          status?: string
          story_text?: string | null
          style?: string
          theme?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          vps_callback_url?: string | null
          youtube_description?: string | null
          youtube_tags?: string[] | null
          youtube_title?: string | null
          youtube_url?: string | null
        }
        Relationships: []
      }
      video_scenes: {
        Row: {
          audio_url: string | null
          camera_movement: string | null
          continuity_notes: string | null
          created_at: string
          duration_seconds: number
          emotion: string | null
          error_message: string | null
          id: string
          image_url: string | null
          last_frame_url: string | null
          narration_text: string | null
          project_id: string
          prompt_text: string
          scene_order: number
          status: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          camera_movement?: string | null
          continuity_notes?: string | null
          created_at?: string
          duration_seconds?: number
          emotion?: string | null
          error_message?: string | null
          id?: string
          image_url?: string | null
          last_frame_url?: string | null
          narration_text?: string | null
          project_id: string
          prompt_text: string
          scene_order: number
          status?: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          audio_url?: string | null
          camera_movement?: string | null
          continuity_notes?: string | null
          created_at?: string
          duration_seconds?: number
          emotion?: string | null
          error_message?: string | null
          id?: string
          image_url?: string | null
          last_frame_url?: string | null
          narration_text?: string | null
          project_id?: string
          prompt_text?: string
          scene_order?: number
          status?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_scenes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "video_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_bot_sessions: {
        Row: {
          created_at: string
          handed_off: boolean
          history: NonNullable<Json>
          phone: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handed_off?: boolean
          history?: NonNullable<Json>
          phone: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          handed_off?: boolean
          history?: NonNullable<Json>
          phone?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      whatsapp_send_dedup: {
        Row: {
          created_at: string
          dedup_key: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedup_key: string
          source: string
        }
        Update: {
          created_at?: string
          dedup_key?: string
          source?: string
        }
        Relationships: []
      }
    }
    Views: {
      evolution_active_conversations: {
        Row: {
          avatar_url: string | null
          instance: string | null
          jid: string | null
          last_message: Json | null
          last_timestamp: number | null
          name: string | null
          phone: string | null
          phone_verified: boolean | null
          unread: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      agenda_phone_matches: {
        Args: { _phone: string; _search: string }
        Returns: boolean
      }
      arm_evolution_archive_retry: {
        Args: { p_fast?: boolean }
        Returns: undefined
      }
      audio_scan_status: {
        Args: { _instance: string }
        Returns: {
          total: number
          unavailable: number
          verified: number
        }[]
      }
      claim_evolution_archive_import: {
        Args: { p_connected: boolean; p_instance: string }
        Returns: {
          connected: boolean
          created_at: string
          instance: string
          last_error: string | null
          lock_token: string | null
          lock_until: string | null
          next_page: number
          saved_count: number
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "evolution_archive_import_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_loyalty_reward: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_whatsapp_send: {
        Args: { p_key: string; p_source: string }
        Returns: boolean
      }
      clean_client_name_emojis: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      clean_client_name_prefixes: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      cleanup_old_audit_logs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_stale_pending_appointments: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fold_search_text: { Args: { value: string }; Returns: string }
      get_agenda_client_labels: {
        Args: { _user_ids: string[] }
        Returns: {
          avatar_url: string
          full_name: string
          user_id: string
        }[]
      }
      get_app_access_status: { Args: Record<PropertyKey, never>; Returns: Json }
      get_booked_slots: {
        Args: { p_date: string; p_partner_id?: string }
        Returns: {
          appointment_time: string
        }[]
      }
      get_public_payment_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          key: string
          value: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_evolution_archive_instances: {
        Args: Record<PropertyKey, never>
        Returns: {
          instance: string
        }[]
      }
      log_audit: {
        Args: {
          _action: string
          _details?: Json
          _user_id: string
          _user_name: string
          _user_role: string
        }
        Returns: undefined
      }
      normalize_client_search: { Args: { _value: string }; Returns: string }
      pending_audio_candidates: {
        Args: {
          _before_id?: string
          _before_jid?: string
          _before_ts?: number
          _instance: string
          _limit?: number
        }
        Returns: {
          content: Json
          jid: string
          message_id: string
          message_timestamp: number
        }[]
      }
      redeem_coupon: { Args: { p_code: string }; Returns: boolean }
      request_evolution_archive_import: {
        Args: { p_instance: string }
        Returns: number
      }
      reset_partner_financials: {
        Args: { _admin_id: string; _partner_id: string }
        Returns: Json
      }
      search_admin_clients: {
        Args: { _from?: string; _search: string; _to?: string }
        Returns: {
          address: string | null
          allow_welcome_roulette: boolean | null
          avatar_url: string | null
          birth_date: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          last_seen: string | null
          phone: string
          sex: string | null
          updated_at: string
          user_id: string
          username: string
        }[]
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_agenda_clients: {
        Args: { _search: string }
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      set_app_access_enabled: { Args: { p_enabled: boolean }; Returns: Json }
      set_app_invoice_notice: { Args: { p_enabled: boolean }; Returns: Json }
      spin_welcome_roulette: { Args: Record<PropertyKey, never>; Returns: Json }
      stop_evolution_archive_retry_if_drained: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      strip_client_name_emojis: { Args: { _name: string }; Returns: string }
      strip_client_name_prefix: { Args: { _name: string }; Returns: string }
      system_health: { Args: Record<PropertyKey, never>; Returns: Json }
      system_maintenance: { Args: Record<PropertyKey, never>; Returns: Json }
      treatment_rooms_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      verify_cron_secret: { Args: { _token: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user" | "partner"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user", "partner"],
    },
  },
} as const
