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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ask_questions: {
        Row: {
          asked_at: string
          id: number
          locale: string
          question: string
        }
        ComputedFields: never
        Insert: {
          asked_at?: string
          id?: never
          locale: string
          question: string
        }
        Update: {
          asked_at?: string
          id?: never
          locale?: string
          question?: string
        }
        Relationships: []
      }
      big_buns_settings: {
        Row: {
          closes_at: string
          created_at: string
          id: number
          opens_at: string
          pickup_day: string | null
          pickup_seq: number
          promo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closes_at: string
          created_at?: string
          id: number
          opens_at: string
          pickup_day?: string | null
          pickup_seq?: number
          promo?: string
          updated_at?: string
        }
        Update: {
          closes_at?: string
          created_at?: string
          id?: number
          opens_at?: string
          pickup_day?: string | null
          pickup_seq?: number
          promo?: string
          updated_at?: string
        }
        Relationships: []
      }
      cron_keys: {
        Row: {
          key: string
          name: string
        }
        ComputedFields: never
        Insert: {
          key: string
          name: string
        }
        Update: {
          key?: string
          name?: string
        }
        Relationships: []
      }
      email_subscriptions: {
        Row: {
          created_at: string
          locale: string
          reservation_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          locale: string
          reservation_id: string
        }
        Update: {
          created_at?: string
          locale?: string
          reservation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_subscriptions_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: true
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          availability: string
          capacity: number | null
          created_at: string
          description: string
          ends_at: string | null
          fee_myr: number | null
          id: string
          is_sample: boolean
          photo_url: string | null
          registration_url: string | null
          requirements: string | null
          starts_at: string
          title: string
          updated_at: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          availability?: string
          capacity?: number | null
          created_at?: string
          description?: string
          ends_at?: string | null
          fee_myr?: number | null
          id?: string
          is_sample?: boolean
          photo_url?: string | null
          registration_url?: string | null
          requirements?: string | null
          starts_at: string
          title: string
          updated_at?: string
          venue?: string
        }
        Update: {
          availability?: string
          capacity?: number | null
          created_at?: string
          description?: string
          ends_at?: string | null
          fee_myr?: number | null
          id?: string
          is_sample?: boolean
          photo_url?: string | null
          registration_url?: string | null
          requirements?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
          venue?: string
        }
        Relationships: []
      }
      guest_sessions: {
        Row: {
          created_at: string
          device_id: string
          expires_at: string
          id: string
          kind: string
          last_seen_at: string
          purpose: string
          reservation_id: string
          revoked_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          expires_at: string
          id?: string
          kind?: string
          last_seen_at?: string
          purpose: string
          reservation_id: string
          revoked_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_id?: string
          expires_at?: string
          id?: string
          kind?: string
          last_seen_at?: string
          purpose?: string
          reservation_id?: string
          revoked_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_sessions_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      mall_directories: {
        Row: {
          created_at: string
          id: string
          imported_at: string | null
          last_error: string | null
          last_error_at: string | null
          name: string
          place_id: string
          source_url: string
          store_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          imported_at?: string | null
          last_error?: string | null
          last_error_at?: string | null
          name: string
          place_id: string
          source_url: string
          store_count?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          imported_at?: string | null
          last_error?: string | null
          last_error_at?: string | null
          name?: string
          place_id?: string
          source_url?: string
          store_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      mall_directory_stores: {
        Row: {
          category: string | null
          created_at: string
          detail_url: string | null
          directory_id: string
          id: string
          lot: string | null
          name: string
          name_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          detail_url?: string | null
          directory_id: string
          id?: string
          lot?: string | null
          name: string
          name_key: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          detail_url?: string | null
          directory_id?: string
          id?: string
          lot?: string | null
          name?: string
          name_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mall_directory_stores_directory_id_fkey"
            columns: ["directory_id"]
            isOneToOne: false
            referencedRelation: "mall_directories"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          available: boolean
          category: string
          code: string | null
          counter_only: boolean
          created_at: string
          description: string
          dietary: string[]
          id: string
          name: string
          photo_credit: string | null
          photo_url: string | null
          price_myr: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          category: string
          code?: string | null
          counter_only?: boolean
          created_at?: string
          description?: string
          dietary?: string[]
          id?: string
          name: string
          photo_credit?: string | null
          photo_url?: string | null
          price_myr: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          available?: boolean
          category?: string
          code?: string | null
          counter_only?: boolean
          created_at?: string
          description?: string
          dietary?: string[]
          id?: string
          name?: string
          photo_credit?: string | null
          photo_url?: string | null
          price_myr?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          channel: string
          created_at: string
          error: string | null
          id: string
          reservation_id: string | null
          status: string
          trigger: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          error?: string | null
          id?: string
          reservation_id?: string | null
          status: string
          trigger: string
          updated_at?: string
        }
        Update: {
          channel?: string
          created_at?: string
          error?: string | null
          id?: string
          reservation_id?: string | null
          status?: string
          trigger?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          menu_item_id: string | null
          name_snapshot: string
          order_id: string
          quantity: number
          unit_price_myr: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          menu_item_id?: string | null
          name_snapshot: string
          order_id: string
          quantity: number
          unit_price_myr: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          menu_item_id?: string | null
          name_snapshot?: string
          order_id?: string
          quantity?: number
          unit_price_myr?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          device_id: string | null
          fulfilment: string
          id: string
          idempotency_key: string | null
          order_number: string
          paid_at: string | null
          payment: string
          pickup_number: number | null
          reservation_id: string | null
          status: string
          total_myr: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          fulfilment: string
          id?: string
          idempotency_key?: string | null
          order_number: string
          paid_at?: string | null
          payment: string
          pickup_number?: number | null
          reservation_id?: string | null
          status?: string
          total_myr: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          fulfilment?: string
          id?: string
          idempotency_key?: string | null
          order_number?: string
          paid_at?: string | null
          payment?: string
          pickup_number?: number | null
          reservation_id?: string | null
          status?: string
          total_myr?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          locale: string
          p256dh: string
          reservation_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          locale?: string
          p256dh: string
          reservation_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          locale?: string
          p256dh?: string
          reservation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          created_at: string
          failures: number
          id: string
          key: string
          locked_until: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failures?: number
          id?: string
          key: string
          locked_until?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          failures?: number
          id?: string
          key?: string
          locked_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reminders: {
        Row: {
          created_at: string
          event_id: string
          id: string
          notified_at: string | null
          reservation_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          notified_at?: string | null
          reservation_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          notified_at?: string | null
          reservation_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminders_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          arrival: string
          booking_id: string
          cancelled_at: string | null
          checked_in_at: string | null
          checked_out_at: string | null
          checkin_session_id: string | null
          created_at: string
          departure: string
          guest_email: string
          guest_name: string
          guests: number
          id: string
          is_seed: boolean
          qr_token: string
          room_id: string
          room_token: string | null
          room_total_myr: number
          room_type_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrival: string
          booking_id: string
          cancelled_at?: string | null
          checked_in_at?: string | null
          checked_out_at?: string | null
          checkin_session_id?: string | null
          created_at?: string
          departure: string
          guest_email: string
          guest_name: string
          guests: number
          id?: string
          is_seed?: boolean
          qr_token: string
          room_id: string
          room_token?: string | null
          room_total_myr: number
          room_type_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          arrival?: string
          booking_id?: string
          cancelled_at?: string | null
          checked_in_at?: string | null
          checked_out_at?: string | null
          checkin_session_id?: string | null
          created_at?: string
          departure?: string
          guest_email?: string
          guest_name?: string
          guests?: number
          id?: string
          is_seed?: boolean
          qr_token?: string
          room_id?: string
          room_token?: string | null
          room_total_myr?: number
          room_type_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "room_types"
            referencedColumns: ["id"]
          },
        ]
      }
      room_types: {
        Row: {
          amenities: string[]
          capacity: number
          code: string
          created_at: string
          demo_rate_myr: number
          description: string
          id: string
          name: string
          photo_url: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amenities?: string[]
          capacity: number
          code: string
          created_at?: string
          demo_rate_myr: number
          description: string
          id?: string
          name: string
          photo_url?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          amenities?: string[]
          capacity?: number
          code?: string
          created_at?: string
          demo_rate_myr?: number
          description?: string
          id?: string
          name?: string
          photo_url?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      rooms: {
        Row: {
          created_at: string
          floor: number
          id: string
          number: string
          room_type_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          floor: number
          id?: string
          number: string
          room_type_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          floor?: number
          id?: string
          number?: string
          room_type_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_room_type_id_fkey"
            columns: ["room_type_id"]
            isOneToOne: false
            referencedRelation: "room_types"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          category: string
          client_key: string | null
          created_at: string
          id: string
          notes: string | null
          quantity: number | null
          reservation_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          client_key?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          quantity?: number | null
          reservation_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          client_key?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          quantity?: number | null
          reservation_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_link_tokens: {
        Row: {
          created_at: string
          expires_at: string
          locale: string
          reservation_id: string
          token_hash: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          locale?: string
          reservation_id: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          locale?: string
          reservation_id?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_link_tokens_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_links: {
        Row: {
          chat_id: number
          created_at: string
          id: string
          locale: string
          reservation_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          id?: string
          locale?: string
          reservation_id: string
        }
        Update: {
          chat_id?: number
          created_at?: string
          id?: string
          locale?: string
          reservation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_links_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      translations_cache: {
        Row: {
          created_at: string
          field: string
          id: string
          locale: string
          source_hash: string
          source_id: string
          source_table: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field: string
          id?: string
          locale: string
          source_hash: string
          source_id: string
          source_table: string
          text: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          field?: string
          id?: string
          locale?: string
          source_hash?: string
          source_id?: string
          source_table?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      checkout_reservation: {
        Args: {
          p_paid: boolean
          p_reservation_id: string
          p_session_id: string
        }
        Returns: Json
      }
      create_booking: {
        Args: {
          p_arrival: string
          p_booking_id: string
          p_departure: string
          p_guest_email: string
          p_guest_name: string
          p_guests: number
          p_qr_token: string
          p_room_total: number
          p_room_type_id: string
        }
        Returns: Json
      }
      place_order: {
        Args: {
          p_device_id: string
          p_fulfilment: string
          p_idempotency_key: string
          p_items: Json
          p_now: string
          p_payment: string
          p_reservation_id: string
        }
        Returns: Json
      }
      record_mall_import_error: {
        Args: {
          p_error: string
          p_name: string
          p_place_id: string
          p_source_url: string
        }
        Returns: undefined
      }
      register_lookup_attempt: {
        Args: { p_keys: string[]; p_lock_seconds: number; p_max: number }
        Returns: number
      }
      register_rate_hit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number }
        Returns: number
      }
      replace_mall_directory: {
        Args: {
          p_name: string
          p_place_id: string
          p_source_url: string
          p_stores: Json
        }
        Returns: number
      }
      reset_demo: { Args: { p_seed: Json }; Returns: number }
      room_topic: { Args: { p_token: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
