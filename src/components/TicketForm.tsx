'use client';

import React, { useState, useRef } from 'react';
import imageCompression from 'browser-image-compression';
import { supabase } from '../lib/supabaseClient';
import styles from './TicketForm.module.css';

const PRODUCT_CATEGORIES = [
  'Ceiling Fans',
  'Inverter Fans',
  'Pedestal Fans',
  'Bracket fans',
  'Exhaust Fans',
  'Air Coolers',
];

const ISSUE_TYPES = [
  'Remote/Regulator Issue',
  'Motor Noise',
  'Heating Up',
  'Dead/Not Powering On',
  'Warranty Claim',
  'Other',
];

export default function TicketForm() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [warrantyCardNumber, setWarrantyCardNumber] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  
  const [isLoading, setIsLoading] = useState(false);
  const [successTicketId, setSuccessTicketId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [compressionProgress, setCompressionProgress] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      const validFiles: File[] = [];

      for (const file of filesArray) {
        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
          alert(`File "${file.name}" exceeds the 5MB size limit.`);
          continue;
        }

        // Validate file type
        const validTypes = ['image/jpeg', 'image/png', 'application/pdf'];
        if (!validTypes.includes(file.type)) {
          alert(`File "${file.name}" has an invalid type. Only JPG, PNG, and PDF are allowed.`);
          continue;
        }

        validFiles.push(file);
      }

      setAttachments(prev => [...prev, ...validFiles]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessTicketId(null);

    try {
      // 1. Generate unique Ticket ID (e.g. SK-12034)
      const randomId = Math.floor(10000 + Math.random() * 90000);
      const ticketId = `SK-${randomId}`;

      // 2. Find or Create User Profile
      let userId: string;
      const { data: existingProfiles, error: fetchUserError } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', email.trim().toLowerCase());

      if (fetchUserError) throw new Error('User check failed: ' + fetchUserError.message);

      if (existingProfiles && existingProfiles.length > 0) {
        userId = existingProfiles[0].id;
      } else {
        const { data: newProfile, error: createUserError } = await supabase
          .from('profiles')
          .insert({
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            full_name: fullName.trim(),
            role: 'customer',
          })
          .select('id')
          .single();

        if (createUserError) throw new Error('User registration failed: ' + createUserError.message);
        userId = newProfile.id;
      }

      // 3. Create Ticket
      const { error: ticketError } = await supabase
        .from('tickets')
        .insert({
          id: ticketId,
          user_id: userId,
          product_category: productCategory,
          issue_type: issueType,
          description: description.trim(),
          status: 'New',
          warranty_card_number: warrantyCardNumber.trim() || null,
        });

      if (ticketError) throw new Error('Ticket creation failed: ' + ticketError.message);

      // 4. Log Creation Event
      await supabase.from('ticket_events').insert({
        ticket_id: ticketId,
        actor_id: userId,
        event_type: 'creation',
        content: `Complaint registered. Ticket ${ticketId} created under category "${productCategory}" for issue "${issueType}".`,
      });

      // 5. Compress and Upload Attachments
      for (const file of attachments) {
        let fileToUpload = file;

        // Compress image if it is an image type
        if (file.type.startsWith('image/')) {
          setCompressionProgress(0);
          try {
            const options = {
              maxSizeMB: 1,
              maxWidthOrHeight: 1920,
              useWebWorker: true,
              onProgress: (p: number) => setCompressionProgress(p),
            };
            fileToUpload = await imageCompression(file, options);
          } catch (compErr) {
            console.warn('Image compression failed, uploading original', compErr);
          } finally {
            setCompressionProgress(null);
          }
        }

        // Upload to Supabase Storage
        const fileExt = file.name.split('.').pop();
        const fileName = `${ticketId}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
        const filePath = `${ticketId}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('attachments')
          .upload(filePath, fileToUpload);

        if (uploadError) {
          console.error('File upload error:', uploadError);
          continue; // Continue uploading other files even if one fails
        }

        // Get public URL
        const { data: urlData } = supabase.storage
          .from('attachments')
          .getPublicUrl(filePath);

        // Record attachment in database
        if (urlData) {
          await supabase.from('attachments').insert({
            ticket_id: ticketId,
            file_url: urlData.publicUrl,
            file_name: file.name,
            file_type: file.type,
          });
        }
      }

      setSuccessTicketId(ticketId);
      // Reset form
      setFullName('');
      setPhone('');
      setEmail('');
      setProductCategory('');
      setIssueType('');
      setDescription('');
      setWarrantyCardNumber('');
      setAttachments([]);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(error.message || 'An error occurred while submitting your ticket.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.formContainer}>
      <h3 className={styles.formTitle}>Lodge a Complaint</h3>
      <p className={styles.formSubtitle}>Provide your appliance details to generate an instant service ticket.</p>

      {successTicketId && (
        <div className={styles.successAlert}>
          <div className={styles.successIcon}>✓</div>
          <div>
            <h4 className={styles.successHeading}>Ticket Submitted Successfully!</h4>
            <p className={styles.successText}>
              Your ticket reference is <strong>#{successTicketId}</strong>. An confirmation email has been triggered.
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className={styles.errorAlert}>
          <div className={styles.errorIcon}>⚠</div>
          <p className={styles.errorText}>{errorMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.inputGroup}>
          <label className={styles.label}>Full Name</label>
          <input
            type="text"
            required
            className={styles.input}
            placeholder="e.g. Muhammad Ali"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
          />
        </div>

        <div className={styles.row}>
          <div className={styles.inputGroup}>
            <label className={styles.label}>Phone Number</label>
            <input
              type="tel"
              required
              className={styles.input}
              placeholder="e.g. 03001234567"
              value={phone}
              onChange={e => setPhone(e.target.value)}
            />
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.label}>Email Address</label>
            <input
              type="email"
              required
              className={styles.input}
              placeholder="e.g. ali@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.inputGroup}>
            <label className={styles.label}>Product Category</label>
            <select
              required
              className={styles.select}
              value={productCategory}
              onChange={e => setProductCategory(e.target.value)}
            >
              <option value="" disabled>Select Category</option>
              {PRODUCT_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.label}>Issue Type</label>
            <select
              required
              className={styles.select}
              value={issueType}
              onChange={e => setIssueType(e.target.value)}
            >
              <option value="" disabled>Select Issue</option>
              {ISSUE_TYPES.map(issue => (
                <option key={issue} value={issue}>{issue}</option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.label}>Warranty Card Number (Optional)</label>
          <input
            type="text"
            className={styles.input}
            placeholder="e.g. SK-W-987654"
            value={warrantyCardNumber}
            onChange={e => setWarrantyCardNumber(e.target.value)}
          />
        </div>

        <div className={styles.inputGroup}>
          <div className={styles.labelContainer}>
            <label className={styles.label}>Detailed Description</label>
            <span className={styles.charCount}>{description.length}/500</span>
          </div>
          <textarea
            required
            maxLength={500}
            className={styles.textarea}
            placeholder="Please describe the issue with your appliance in detail..."
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={4}
          />
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.label}>Attachments (Optional)</label>
          <div 
            className={styles.dropzone}
            onClick={() => fileInputRef.current?.click()}
          >
            <span className={styles.uploadIcon}>📎</span>
            <span className={styles.dropzoneText}>Click to upload receipts, photos, or fault videos</span>
            <span className={styles.dropzoneSubtext}>Max 5MB (JPG, PNG, PDF)</span>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,application/pdf"
              className={styles.hiddenInput}
              onChange={handleFileChange}
            />
          </div>

          {attachments.length > 0 && (
            <div className={styles.fileList}>
              {attachments.map((file, index) => (
                <div key={index} className={styles.fileItem}>
                  <span className={styles.fileName}>{file.name}</span>
                  <span className={styles.fileSize}>({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                  <button 
                    type="button" 
                    className={styles.removeBtn}
                    onClick={() => removeAttachment(index)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {compressionProgress !== null && (
          <div className={styles.progressContainer}>
            <p className={styles.progressText}>Compressing images ({Math.round(compressionProgress * 100)}%)...</p>
          </div>
        )}

        <button 
          type="submit" 
          disabled={isLoading} 
          className={styles.submitButton}
        >
          {isLoading ? 'Submitting ticket...' : 'Submit Support Ticket'}
        </button>
      </form>
    </div>
  );
}
