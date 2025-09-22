"use client";

import { addToast } from "@heroui/react";
import emailjs from 'emailjs-com';
import React, {
    useCallback,
    useEffect,
    useState,
} from "react";

import { ContactCard } from "@/components/contact/contact-card";
import { ContactForm } from "@/components/contact/contact-form";
import { ContactMap } from "@/components/contact/contact-map";
import { ContactFormData, ContactPageState } from "@/components/contact/types";
import { PageHeader } from "@/components/page-header";
import { DATA } from "@/data";

const EMAIL_CONFIG = {
    serviceId: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
    templateId: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
    publicKey: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
};

// Браузерын Geolocation API-ийн төрлүүдийг ашиглах
// Бид өөр интерфейс тодорхойлохгүй, харин браузерын өөрийн төрлүүдийг ашиглана

const ContactPage: React.FC = () => {
    const [state, setState] = useState<ContactPageState>({
        isSubmitting: false,
        isSuccess: false,
        error: null,
    });

    const [userLocation, setUserLocation] = useState<{
        latitude: number | null;
        longitude: number | null;
        accuracy: number | null;
        error: string | null;
    }>({
        latitude: null,
        longitude: null,
        accuracy: null,
        error: null,
    });

    // Газрын байршил авах функц
    const getUserLocation = useCallback(() => {
        if (!navigator.geolocation) {
            setUserLocation(prev => ({
                ...prev,
                error: "Таны хөтөч газрын байршил авах боломжийг дэмждэггүй"
            }));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setUserLocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                    error: null,
                });
            },
            (error) => {
                let errorMessage = "Газрын байршил авахад алдаа гарлаа";

                switch (error.code) {
                    case error.PERMISSION_DENIED:
                        errorMessage = "Газрын байршил авах зөвшөөрөл татгалзсан байна";
                        break;
                    case error.POSITION_UNAVAILABLE:
                        errorMessage = "Газрын байршлын мэдээлэл түр хугацаанд боломжгүй байна";
                        break;
                    case error.TIMEOUT:
                        errorMessage = "Газрын байршил авах хүсэлт хугацааны алдаатай боллоо";
                        break;
                }

                setUserLocation(prev => ({
                    ...prev,
                    error: errorMessage
                }));
            },
            {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0
            }
        );
    }, []);

    // Компонент ачаалахад газрын байршил авах
    useEffect(() => {
        getUserLocation();
    }, [getUserLocation]);

    const handleSubmit = useCallback(
        async (formData: ContactFormData): Promise<void> => {
            setState((prev) => ({ ...prev, isSubmitting: true, error: null }));

            const missingVars = Object.entries(EMAIL_CONFIG)
                .filter(([_, value]) => !value)
                .map(([key]) => `NEXT_PUBLIC_EMAILJS_${key.toUpperCase().replace(/([A-Z])/g, "_$1")}`);

            if (missingVars.length > 0) {
                console.error("Email configuration is incomplete:", missingVars);
                addToast({
                    title: "Failed to Send Message",
                    description: "Email configuration is incomplete. Please check environment variables.",
                    color: "danger",
                });
                setState((prev) => ({ ...prev, isSubmitting: false }));
                return;
            }

            try {
                // Газрын байршлын мэдээллийг бэлтгэх
                const locationInfo = userLocation.latitude && userLocation.longitude
                    ? `Хэрэглэгчийн байршил: 
             Өргөрөг: ${userLocation.latitude}, 
             Уртраг: ${userLocation.longitude},
             Нарийвчлал: ${userLocation.accuracy} метр
             Google Maps: https://www.google.com/maps?q=${userLocation.latitude},${userLocation.longitude}`
                    : "Хэрэглэгчийн байршил авахад алдаа гарсан эсвэл зөвшөөрөл олгоогүй байна";

                const templateParams = {
                    from_name: formData.name,
                    from_email: formData.email,
                    subject: formData.subject,
                    message: `${formData.message}\n\n---\n${locationInfo}`,
                    user_location: userLocation.latitude && userLocation.longitude
                        ? `${userLocation.latitude},${userLocation.longitude}`
                        : "Not available",
                };

                await emailjs.send(
                    EMAIL_CONFIG.serviceId!,
                    EMAIL_CONFIG.templateId!,
                    templateParams,
                    EMAIL_CONFIG.publicKey!,
                );

                setState((prev) => ({ ...prev, isSuccess: true }));
                addToast({
                    title: "Message Sent Successfully",
                    description:
                        "Thank you for your message! I'll get back to you soon.",
                    color: "success",
                });
            } catch (error) {
                const errorMessage =
                    error instanceof Error
                        ? error.message
                        : "Failed to send message. Please try again later.";

                setState((prev) => ({ ...prev, error: errorMessage }));
                addToast({
                    title: "Failed to Send Message",
                    description: errorMessage,
                    color: "danger",
                });
            } finally {
                setState((prev) => ({ ...prev, isSubmitting: false }));
            }
        },
        [userLocation],
    );

    const handleReset = useCallback(() => {
        setState({
            isSubmitting: false,
            isSuccess: false,
            error: null,
        });
    }, []);

    // Байршил дахин авах функцийг ContactForm-д дамжуулах
    const handleRetryLocation = useCallback(() => {
        setUserLocation({
            latitude: null,
            longitude: null,
            accuracy: null,
            error: null,
        });
        getUserLocation();
    }, [getUserLocation]);

    return (
        <section className="py-20">
            <PageHeader texts={DATA.morphingTexts.contact} />
            <div className="container mx-auto px-4">
                <ContactCard heading={DATA.contact.heading}>
                    <ContactMap src={DATA.contact.location.mapSrc} />
                    <ContactForm
                        isSubmitting={state.isSubmitting}
                        isSuccess={state.isSuccess}
                        onReset={handleReset}
                        onSubmit={handleSubmit}
                        locationData={userLocation}
                        onRetryLocation={handleRetryLocation}
                    />
                </ContactCard>

                {state.error && (
                    <div className="mt-6 p-4 bg-danger-50 border border-danger-200 rounded-lg">
                        <p className="text-danger-700 text-sm">{state.error}</p>
                    </div>
                )}
            </div>
        </section>
    );
};

export default ContactPage;
