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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_calls: {
        Row: {
          created_at: string
          id: string
          kind: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      conversation_members: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string | null
          type: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string | null
          type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string | null
          type?: string
        }
        Relationships: []
      }
      exercise_media: {
        Row: {
          created_at: string
          execution: string | null
          exercise_key: string
          setup: string | null
          title: string | null
          youtube_id: string
        }
        Insert: {
          created_at?: string
          execution?: string | null
          exercise_key: string
          setup?: string | null
          title?: string | null
          youtube_id: string
        }
        Update: {
          created_at?: string
          execution?: string | null
          exercise_key?: string
          setup?: string | null
          title?: string | null
          youtube_id?: string
        }
        Relationships: []
      }
      exercise_notes: {
        Row: {
          exercise_key: string
          id: string
          note: string
          session_id: string
          user_id: string
        }
        Insert: {
          exercise_key: string
          id?: string
          note?: string
          session_id: string
          user_id?: string
        }
        Update: {
          exercise_key?: string
          id?: string
          note?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_swaps: {
        Row: {
          created_at: string
          end_date: string | null
          exercise_name: string
          id: string
          program_exercise_id: string
          start_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          end_date?: string | null
          exercise_name: string
          id?: string
          program_exercise_id: string
          start_date: string
          user_id?: string
        }
        Update: {
          created_at?: string
          end_date?: string | null
          exercise_name?: string
          id?: string
          program_exercise_id?: string
          start_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_swaps_program_exercise_id_fkey"
            columns: ["program_exercise_id"]
            isOneToOne: false
            referencedRelation: "program_exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invites: {
        Row: {
          code: string
          conversation_id: string
          created_at: string
          created_by: string
          revoked_at: string | null
        }
        Insert: {
          code?: string
          conversation_id: string
          created_at?: string
          created_by?: string
          revoked_at?: string | null
        }
        Update: {
          code?: string
          conversation_id?: string
          created_at?: string
          created_by?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      guide_questions: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      invite_attempts: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      meals: {
        Row: {
          calories: number
          carbs_g: number
          created_at: string
          eaten_on: string
          fat_g: number
          id: string
          name: string
          note: string | null
          protein_g: number
          source: string | null
          user_id: string
        }
        Insert: {
          calories: number
          carbs_g?: number
          created_at?: string
          eaten_on: string
          fat_g?: number
          id?: string
          name: string
          note?: string | null
          protein_g?: number
          source?: string | null
          user_id?: string
        }
        Update: {
          calories?: number
          carbs_g?: number
          created_at?: string
          eaten_on?: string
          fat_g?: number
          id?: string
          name?: string
          note?: string | null
          protein_g?: number
          source?: string | null
          user_id?: string
        }
        Relationships: []
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          kind: string
          media_path: string | null
          media_type: string | null
          sender_id: string
          workout_session_id: string | null
        }
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          id?: string
          kind?: string
          media_path?: string | null
          media_type?: string | null
          sender_id?: string
          workout_session_id?: string | null
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          kind?: string
          media_path?: string | null
          media_type?: string | null
          sender_id?: string
          workout_session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_workout_session_id_fkey"
            columns: ["workout_session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_profiles: {
        Row: {
          activity: string | null
          age: number | null
          calories: number | null
          carbs_g: number | null
          created_at: string
          fat_g: number | null
          goal: string | null
          height_cm: number | null
          notes: string | null
          pace: string | null
          plan_generated_at: string | null
          plan_summary: string | null
          protein_g: number | null
          sex: string | null
          training_days: number | null
          updated_at: string
          user_id: string
          weight_kg: number | null
        }
        Insert: {
          activity?: string | null
          age?: number | null
          calories?: number | null
          carbs_g?: number | null
          created_at?: string
          fat_g?: number | null
          goal?: string | null
          height_cm?: number | null
          notes?: string | null
          pace?: string | null
          plan_generated_at?: string | null
          plan_summary?: string | null
          protein_g?: number | null
          sex?: string | null
          training_days?: number | null
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Update: {
          activity?: string | null
          age?: number | null
          calories?: number | null
          carbs_g?: number | null
          created_at?: string
          fat_g?: number | null
          goal?: string | null
          height_cm?: number | null
          notes?: string | null
          pace?: string | null
          plan_generated_at?: string | null
          plan_summary?: string | null
          protein_g?: number | null
          sex?: string | null
          training_days?: number | null
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          program_id: string | null
          share_workouts: boolean
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          program_id?: string | null
          share_workouts?: boolean
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          program_id?: string | null
          share_workouts?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      program_days: {
        Row: {
          day_notes: string | null
          id: string
          program_id: string
          sort_order: number
          title: string
          weekday: number
        }
        Insert: {
          day_notes?: string | null
          id?: string
          program_id: string
          sort_order?: number
          title: string
          weekday: number
        }
        Update: {
          day_notes?: string | null
          id?: string
          program_id?: string
          sort_order?: number
          title?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "program_days_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      program_exercises: {
        Row: {
          duration_seconds: number | null
          id: string
          letter: string
          name: string
          note: string | null
          program_day_id: string
          rep_max: number | null
          rep_min: number | null
          rest_max_seconds: number
          rest_min_seconds: number
          section: string
          sets: number
          tempo: string | null
        }
        Insert: {
          duration_seconds?: number | null
          id?: string
          letter: string
          name: string
          note?: string | null
          program_day_id: string
          rep_max?: number | null
          rep_min?: number | null
          rest_max_seconds?: number
          rest_min_seconds?: number
          section?: string
          sets?: number
          tempo?: string | null
        }
        Update: {
          duration_seconds?: number | null
          id?: string
          letter?: string
          name?: string
          note?: string | null
          program_day_id?: string
          rep_max?: number | null
          rep_min?: number | null
          rest_max_seconds?: number
          rest_min_seconds?: number
          section?: string
          sets?: number
          tempo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "program_exercises_program_day_id_fkey"
            columns: ["program_day_id"]
            isOneToOne: false
            referencedRelation: "program_days"
            referencedColumns: ["id"]
          },
        ]
      }
      programs: {
        Row: {
          block_name: string
          coach_notes: string | null
          created_at: string
          created_by: string | null
          guide_url: string | null
          id: string
          is_active: boolean
          is_featured: boolean
          name: string
          rir: string | null
          rir_week1: string | null
          start_date: string
          total_weeks: number
        }
        Insert: {
          block_name: string
          coach_notes?: string | null
          created_at?: string
          created_by?: string | null
          guide_url?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name: string
          rir?: string | null
          rir_week1?: string | null
          start_date: string
          total_weeks: number
        }
        Update: {
          block_name?: string
          coach_notes?: string | null
          created_at?: string
          created_by?: string | null
          guide_url?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name?: string
          rir?: string | null
          rir_week1?: string | null
          start_date?: string
          total_weeks?: number
        }
        Relationships: []
      }
      session_reviews: {
        Row: {
          created_at: string
          session_id: string
          summary: string
          user_id: string
        }
        Insert: {
          created_at?: string
          session_id: string
          summary: string
          user_id?: string
        }
        Update: {
          created_at?: string
          session_id?: string
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_reviews_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      set_logs: {
        Row: {
          completed: boolean
          created_at: string
          exercise_key: string
          exercise_name: string
          id: string
          reps: number | null
          session_id: string
          set_number: number
          user_id: string
          weight_kg: number | null
        }
        Insert: {
          completed?: boolean
          created_at?: string
          exercise_key: string
          exercise_name: string
          id?: string
          reps?: number | null
          session_id: string
          set_number: number
          user_id?: string
          weight_kg?: number | null
        }
        Update: {
          completed?: boolean
          created_at?: string
          exercise_key?: string
          exercise_name?: string
          id?: string
          reps?: number | null
          session_id?: string
          set_number?: number
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "set_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sessions: {
        Row: {
          coach_summary: string | null
          completed_at: string | null
          day_title: string | null
          id: string
          notes: string | null
          program_day_id: string | null
          session_date: string
          started_at: string
          user_id: string
        }
        Insert: {
          coach_summary?: string | null
          completed_at?: string | null
          day_title?: string | null
          id?: string
          notes?: string | null
          program_day_id?: string | null
          session_date: string
          started_at?: string
          user_id?: string
        }
        Update: {
          coach_summary?: string | null
          completed_at?: string | null
          day_title?: string | null
          id?: string
          notes?: string | null
          program_day_id?: string | null
          session_date?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_program_day_id_fkey"
            columns: ["program_day_id"]
            isOneToOne: false
            referencedRelation: "program_days"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_see_message: { Args: { _message_id: string }; Returns: boolean }
      create_group_invite: {
        Args: { _conversation_id?: string }
        Returns: {
          code: string
          conversation_id: string
        }[]
      }
      get_or_create_dm: { Args: { other_user_id: string }; Returns: string }
      import_program: { Args: { p: Json }; Returns: string }
      is_member: { Args: { _conversation_id: string }; Returns: boolean }
      is_member_path: { Args: { _path: string }; Returns: boolean }
      my_conversations: {
        Args: never
        Returns: {
          id: string
          last_at: string
          last_body: string
          last_kind: string
          last_media_type: string
          last_sender: string
          name: string
          other_name: string
          other_user_id: string
          type: string
          unread: number
        }[]
      }
      redeem_group_invite: {
        Args: { _code: string }
        Returns: {
          conversation_id: string
          name: string
        }[]
      }
      shares_workouts: { Args: { uid: string }; Returns: boolean }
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
