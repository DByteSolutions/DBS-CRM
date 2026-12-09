import mongoose, { Document, Schema } from 'mongoose';

export interface IEmailNotificationSettings {
  settingsKey: string;
  /** Master switch for outbound automatic (event-driven) notification emails. */
  automaticEnabled: boolean;
  /** Template/message-type ids explicitly disabled by an admin. */
  disabledTemplateIds: string[];
  updatedBy?: string | null;
  updatedByName?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type EmailNotificationSettingsDocument = Document<
  unknown,
  object,
  IEmailNotificationSettings
> &
  IEmailNotificationSettings;

const EmailNotificationSettingsSchema = new Schema<IEmailNotificationSettings>(
  {
    settingsKey: {
      type: String,
      required: true,
      unique: true,
      default: 'email_notifications',
      trim: true,
    },
    automaticEnabled: { type: Boolean, required: true, default: false },
    disabledTemplateIds: { type: [String], default: [] },
    updatedBy: { type: String, default: null, trim: true, maxlength: 80 },
    updatedByName: { type: String, default: null, trim: true, maxlength: 200 },
  },
  {
    timestamps: true,
    collection: 'email_notification_settings',
  }
);

// Single-document collection keyed by a fixed settings key.
EmailNotificationSettingsSchema.index(
  { settingsKey: 1 },
  { unique: true, name: 'idx_email_notification_settings_key' }
);

export const EmailNotificationSettingsModel =
  mongoose.models.EmailNotificationSettings ||
  mongoose.model<IEmailNotificationSettings>(
    'EmailNotificationSettings',
    EmailNotificationSettingsSchema
  );
