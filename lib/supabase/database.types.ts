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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      community_values: {
        Row: {
          approval_evidence: string | null
          approved_at: string | null
          created_at: string
          effective_at: string
          id: number
          import_run_dataset: string | null
          import_run_id: number | null
          moderation_status: string
          reviewed_at: string | null
          revoked_at: string | null
          source_id: number
          source_key: string
          updated_at: string
          value: number
          value_text: string | null
          variant_id: number
        }
        ComputedFields: never
        Insert: {
          approval_evidence?: string | null
          approved_at?: string | null
          created_at?: string
          effective_at: string
          id?: never
          import_run_dataset?: never
          import_run_id?: number | null
          moderation_status?: string
          reviewed_at?: string | null
          revoked_at?: string | null
          source_id: number
          source_key: string
          updated_at?: string
          value: number
          value_text?: never
          variant_id: number
        }
        Update: {
          approval_evidence?: string | null
          approved_at?: string | null
          created_at?: string
          effective_at?: string
          id?: never
          import_run_dataset?: never
          import_run_id?: number | null
          moderation_status?: string
          reviewed_at?: string | null
          revoked_at?: string | null
          source_id?: number
          source_key?: string
          updated_at?: string
          value?: number
          value_text?: never
          variant_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_values_import_run_matches_source_dataset"
            columns: ["import_run_id", "source_id", "import_run_dataset"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id", "source_id", "dataset"]
          },
          {
            foreignKeyName: "community_values_source_key_matches_id"
            columns: ["source_id", "source_key"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id", "source_key"]
          },
          {
            foreignKeyName: "community_values_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      data_sources: {
        Row: {
          allowed_capabilities: string[]
          attribution_required: boolean | null
          attribution_text: string | null
          base_url: string
          commercial_use_status: string
          created_at: string
          display_name: string
          docs_url: string | null
          id: number
          last_success_at: string | null
          permission_notes: string | null
          permission_status: string
          reviewed_at: string | null
          source_key: string
          terms_url: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_capabilities?: string[]
          attribution_required?: boolean | null
          attribution_text?: string | null
          base_url: string
          commercial_use_status?: string
          created_at?: string
          display_name: string
          docs_url?: string | null
          id?: never
          last_success_at?: string | null
          permission_notes?: string | null
          permission_status?: string
          reviewed_at?: string | null
          source_key: string
          terms_url?: string | null
        }
        Update: {
          allowed_capabilities?: string[]
          attribution_required?: boolean | null
          attribution_text?: string | null
          base_url?: string
          commercial_use_status?: string
          created_at?: string
          display_name?: string
          docs_url?: string | null
          id?: never
          last_success_at?: string | null
          permission_notes?: string | null
          permission_status?: string
          reviewed_at?: string | null
          source_key?: string
          terms_url?: string | null
        }
        Relationships: []
      }
      exists_history: {
        Row: {
          created_at: string
          fetched_at: string
          id: number
          import_run_dataset: string
          import_run_id: number
          is_published: boolean
          observed_at: string
          observed_at_basis: string
          published_at: string | null
          source_id: number
          source_key: string
          value: number
          value_text: string | null
          variant_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fetched_at: string
          id?: never
          import_run_dataset: string
          import_run_id: number
          is_published?: boolean
          observed_at: string
          observed_at_basis: string
          published_at?: string | null
          source_id: number
          source_key: string
          value: number
          value_text?: never
          variant_id: number
        }
        Update: {
          created_at?: string
          fetched_at?: string
          id?: never
          import_run_dataset?: string
          import_run_id?: number
          is_published?: boolean
          observed_at?: string
          observed_at_basis?: string
          published_at?: string | null
          source_id?: number
          source_key?: string
          value?: number
          value_text?: never
          variant_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "exists_history_import_run_matches_source_dataset"
            columns: ["import_run_id", "source_id", "import_run_dataset"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id", "source_id", "dataset"]
          },
          {
            foreignKeyName: "exists_history_source_key_matches_id"
            columns: ["source_id", "source_key"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id", "source_key"]
          },
          {
            foreignKeyName: "exists_history_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      game_releases: {
        Row: {
          created_at: string
          id: number
          import_run_dataset: string | null
          import_run_id: number | null
          is_published: boolean
          official_released_at: string | null
          published_at: string | null
          release_key: string
          source_id: number
          source_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          import_run_dataset?: never
          import_run_id?: number | null
          is_published?: boolean
          official_released_at?: string | null
          published_at?: string | null
          release_key: string
          source_id: number
          source_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          import_run_dataset?: never
          import_run_id?: number | null
          is_published?: boolean
          official_released_at?: string | null
          published_at?: string | null
          release_key?: string
          source_id?: number
          source_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_releases_import_run_matches_source_dataset"
            columns: ["import_run_id", "source_id", "import_run_dataset"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id", "source_id", "dataset"]
          },
          {
            foreignKeyName: "game_releases_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      import_runs: {
        Row: {
          checkpoint_at: string | null
          checkpoint_page: number | null
          checksum: string | null
          dataset: string
          error_code: string | null
          error_summary: string | null
          finished_at: string | null
          id: number
          records_fetched: number
          records_inserted: number
          records_rejected: number
          records_skipped: number
          records_updated: number
          run_id: string
          source_id: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          checkpoint_at?: string | null
          checkpoint_page?: number | null
          checksum?: string | null
          dataset: string
          error_code?: string | null
          error_summary?: never
          finished_at?: string | null
          id?: never
          records_fetched?: number
          records_inserted?: number
          records_rejected?: number
          records_skipped?: number
          records_updated?: number
          run_id?: string
          source_id: number
          started_at?: string
          status?: string
        }
        Update: {
          checkpoint_at?: string | null
          checkpoint_page?: number | null
          checksum?: string | null
          dataset?: string
          error_code?: string | null
          error_summary?: never
          finished_at?: string | null
          id?: never
          records_fetched?: number
          records_inserted?: number
          records_rejected?: number
          records_skipped?: number
          records_updated?: number
          run_id?: string
          source_id?: number
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      item_images: {
        Row: {
          asset_id: string
          created_at: string
          id: number
          image_url: string
          is_published: boolean
          permission_evidence: string | null
          permission_status: string
          published_at: string | null
          reviewed_at: string | null
          source_id: number
          updated_at: string
          variant_id: number
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          id?: never
          image_url: string
          is_published?: boolean
          permission_evidence?: string | null
          permission_status?: string
          published_at?: string | null
          reviewed_at?: string | null
          source_id: number
          updated_at?: string
          variant_id: number
        }
        Update: {
          asset_id?: string
          created_at?: string
          id?: never
          image_url?: string
          is_published?: boolean
          permission_evidence?: string | null
          permission_status?: string
          published_at?: string | null
          reviewed_at?: string | null
          source_id?: number
          updated_at?: string
          variant_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "item_images_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_images_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      item_variants: {
        Row: {
          created_at: string
          first_seen_at: string
          id: number
          is_active: boolean
          is_published: boolean
          item_id: number
          last_seen_at: string
          modifiers: NonNullable<Json>
          pet_type: string | null
          published_at: string | null
          shiny: boolean | null
          source_id: number
          tier: number | null
          variant_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_seen_at?: string
          id?: never
          is_active?: boolean
          is_published?: boolean
          item_id: number
          last_seen_at?: string
          modifiers?: NonNullable<Json>
          pet_type?: string | null
          published_at?: string | null
          shiny?: boolean | null
          source_id: number
          tier?: number | null
          variant_key: string
        }
        Update: {
          created_at?: string
          first_seen_at?: string
          id?: never
          is_active?: boolean
          is_published?: boolean
          item_id?: number
          last_seen_at?: string
          modifiers?: NonNullable<Json>
          pet_type?: string | null
          published_at?: string | null
          shiny?: boolean | null
          source_id?: number
          tier?: number | null
          variant_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_variants_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_variants_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          catalogue_art?: string | null
          canonical_key: string
          created_at: string
          description: string | null
          display_name: string
          first_seen_at: string
          game_category: string
          id: number
          is_active: boolean
          is_published: boolean
          kind: string | null
          last_seen_at: string
          published_at: string | null
          rarity: string | null
          slug: string
          source_id: number
          tier: number | null
          tradeable: boolean | null
        }
        ComputedFields: never
        Insert: {
          canonical_key: string
          created_at?: string
          description?: string | null
          display_name: string
          first_seen_at?: string
          game_category: string
          id?: never
          is_active?: boolean
          is_published?: boolean
          kind?: string | null
          last_seen_at?: string
          published_at?: string | null
          rarity?: string | null
          slug: string
          source_id: number
          tier?: number | null
          tradeable?: boolean | null
        }
        Update: {
          canonical_key?: string
          created_at?: string
          description?: string | null
          display_name?: string
          first_seen_at?: string
          game_category?: string
          id?: never
          is_active?: boolean
          is_published?: boolean
          kind?: string | null
          last_seen_at?: string
          published_at?: string | null
          rarity?: string | null
          slug?: string
          source_id?: number
          tier?: number | null
          tradeable?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "items_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      market_latest: {
        Row: {
          created_at: string
          fetched_at: string
          id: number
          import_run_dataset: string | null
          import_run_id: number
          is_published: boolean
          metric: string
          provider_observed_at: string | null
          published_at: string | null
          source_id: number
          source_key: string
          updated_at: string
          value: number
          value_text: string | null
          variant_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fetched_at: string
          id?: never
          import_run_dataset?: never
          import_run_id: number
          is_published?: boolean
          metric: string
          provider_observed_at?: string | null
          published_at?: string | null
          source_id: number
          source_key: string
          updated_at?: string
          value: number
          value_text?: never
          variant_id: number
        }
        Update: {
          created_at?: string
          fetched_at?: string
          id?: never
          import_run_dataset?: never
          import_run_id?: number
          is_published?: boolean
          metric?: string
          provider_observed_at?: string | null
          published_at?: string | null
          source_id?: number
          source_key?: string
          updated_at?: string
          value?: number
          value_text?: never
          variant_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_latest_import_run_matches_source_dataset"
            columns: ["import_run_id", "source_id", "import_run_dataset"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id", "source_id", "dataset"]
          },
          {
            foreignKeyName: "market_latest_source_key_matches_id"
            columns: ["source_id", "source_key"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id", "source_key"]
          },
          {
            foreignKeyName: "market_latest_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      rap_history: {
        Row: {
          created_at: string
          fetched_at: string
          id: number
          import_run_dataset: string
          import_run_id: number
          is_published: boolean
          observed_at: string
          observed_at_basis: string
          published_at: string | null
          source_id: number
          source_key: string
          value: number
          value_text: string | null
          variant_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fetched_at: string
          id?: never
          import_run_dataset: string
          import_run_id: number
          is_published?: boolean
          observed_at: string
          observed_at_basis: string
          published_at?: string | null
          source_id: number
          source_key: string
          value: number
          value_text?: never
          variant_id: number
        }
        Update: {
          created_at?: string
          fetched_at?: string
          id?: never
          import_run_dataset?: string
          import_run_id?: number
          is_published?: boolean
          observed_at?: string
          observed_at_basis?: string
          published_at?: string | null
          source_id?: number
          source_key?: string
          value?: number
          value_text?: never
          variant_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rap_history_import_run_matches_source_dataset"
            columns: ["import_run_id", "source_id", "import_run_dataset"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id", "source_id", "dataset"]
          },
          {
            foreignKeyName: "rap_history_source_key_matches_id"
            columns: ["source_id", "source_key"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id", "source_key"]
          },
          {
            foreignKeyName: "rap_history_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      source_item_keys: {
        Row: {
          created_at: string
          id: number
          last_seen_at: string
          match_basis: string | null
          match_notes: string | null
          match_status: string
          matched_at: string | null
          provider_category: string
          provider_item_key: string
          provider_modifiers: NonNullable<Json>
          reviewed_at: string | null
          source_id: number
          variant_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          last_seen_at?: string
          match_basis?: string | null
          match_notes?: string | null
          match_status?: string
          matched_at?: string | null
          provider_category: string
          provider_item_key: string
          provider_modifiers?: NonNullable<Json>
          reviewed_at?: string | null
          source_id: number
          variant_id?: number | null
        }
        Update: {
          created_at?: string
          id?: never
          last_seen_at?: string
          match_basis?: string | null
          match_notes?: string | null
          match_status?: string
          matched_at?: string | null
          provider_category?: string
          provider_item_key?: string
          provider_modifiers?: NonNullable<Json>
          reviewed_at?: string | null
          source_id?: number
          variant_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "source_item_keys_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_item_keys_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_community_value_history: {
        Args: {
          p_before?: string
          p_limit?: number
          p_source_key: string
          p_variant_id: number
        }
        Returns: {
          approved_at: string
          effective_at: string
          source_key: string
          value_text: string
          variant_id: number
        }[]
      }
      get_current_community_values: {
        Args: { p_variant_ids: number[] }
        Returns: {
          approved_at: string
          effective_at: string
          source_key: string
          value_text: string
          variant_id: number
        }[]
      }
      get_market_history: {
        Args: {
          p_before?: string
          p_limit?: number
          p_metric: string
          p_source_key: string
          p_variant_id: number
        }
        Returns: {
          fetched_at: string
          metric: string
          observed_at: string
          observed_at_basis: string
          source_key: string
          value_text: string
          variant_id: number
        }[]
      }
      get_public_source_attribution: {
        Args: { p_source_keys: string[] }
        Returns: {
          attribution_required: boolean
          attribution_text: string
          display_name: string
          source_key: string
        }[]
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
